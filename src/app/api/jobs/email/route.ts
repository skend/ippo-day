import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  todayKey, weekdayBit, storedDateToDayKey, compareKeys, addDays,
} from "@/lib/dates";
import {
  evaluateHabit, adherence,
  ADHERENCE_REFINE_THRESHOLD,
  type EntryFlag,
} from "@/lib/streaks";
import {
  appUrl, renderRefineEmail, renderGentleEmail, renderDigestEmail, sendEmail,
} from "@/lib/emails";
import * as Sentry from "@sentry/nextjs";

export const instant = false;

// ── The nightly email job (Epic 8) ──────────────────────────────────────────
// Trigger: an external hourly scheduler POSTs here with `Authorization:
// Bearer ${CRON_SECRET}`. Per user we process a kind only when
//   localHour >= user.sendHour   AND   no SendLedger row for (kind, today)
// Caps: max 2 emails/user/week ACROSS kinds (pre-send check), priority
// refine > gentle > digest. Skips unsubscribed users, paused/archived habits.

function localHourIn(tz: string, now: Date): number {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, hour: "2-digit", hour12: false,
  }).format(now);
  return Number(formatted.slice(0, 2));
}

async function guard(request: Request): Promise<boolean> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

function sentThisWeek(userId: string): Promise<number> {
  const since = new Date(Date.now() - 7 * 86_400_000);
  return prisma.sendLedger.count({ where: { userId, sentAt: { gte: since } } });
}

async function alreadySent(userId: string, kind: string, dateKey: string): Promise<boolean> {
  const row = await prisma.sendLedger.findUnique({
    where: { userId_kind_dateKey: { userId, kind: kind.toUpperCase() as "DIGEST" | "REFINE" | "GENTLE", dateKey } },
  });
  return row !== null;
}

async function markSent(userId: string, kind: string, dateKey: string) {
  await prisma.sendLedger.create({ data: { userId, kind: kind.toUpperCase() as "DIGEST" | "REFINE" | "GENTLE", dateKey } });
}

async function processUser(
  user: {
    id: string; email: string; timezone: string; digestEnabled: boolean; sendHour: number;
  },
  now: Date,
  base: string,
  dryRun: boolean
): Promise<string[]> {
  const sent: string[] = [];
  const tz = user.timezone || "UTC";
  const today = todayKey(tz, now);

  // Time gating: local hour at/after the user's send hour.
  const hour = localHourIn(tz, now);
  if (hour < user.sendHour) return sent;

  const habits = await prisma.habit.findMany({
    where: { userId: user.id, status: "ACTIVE" },
    include: { refinements: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (habits.length === 0) return sent;

  const lookback = addDays(today, -60);
  const entryRows = await prisma.entry.findMany({
    where: { habit: { userId: user.id }, date: { gte: new Date(`${lookback}T00:00:00.000Z`) } },
    select: { habitId: true, date: true, completed: true, twoMinuteOnly: true, backfilled: true },
  });
  const entriesByHabit = new Map<string, Map<string, EntryFlag>>();
  for (const e of entryRows) {
    const key = storedDateToDayKey(e.date);
    if (compareKeys(key, today) > 0) continue;
    let m = entriesByHabit.get(e.habitId);
    if (!m) entriesByHabit.set(e.habitId, (m = new Map()));
    m.set(key, { completed: e.completed, twoMinuteOnly: e.twoMinuteOnly, backfilled: e.backfilled });
  }

  // Evaluate (M2 window: anchor = max(createdAt, lastRefinement)).
  type Evaluation = { habitId: string; behavior: string; twoMinuteVersion: string; adherencePct: number | null; nmt: boolean };
  const evaluations: Evaluation[] = habits.map((h) => {
    const refineAnchor = h.refinements[0] ? storedDateToDayKey(h.refinements[0].createdAt) : null;
    const createdKey = storedDateToDayKey(h.createdAt);
    const anchor = refineAnchor && compareKeys(refineAnchor, createdKey) > 0 ? refineAnchor : createdKey;
    const schedule = { daysOfWeek: h.daysOfWeek, anchorKey: compareKeys(anchor, today) > 0 ? today : anchor };
    const entryMap = entriesByHabit.get(h.id) ?? new Map<string, EntryFlag>();
    const evaluation = evaluateHabit(schedule, entryMap, today);
    const adh = adherence(schedule, entryMap, today);
    const expectedToday = (weekdayBit(today) & h.daysOfWeek) !== 0;
    return {
      habitId: h.id,
      behavior: h.behavior,
      twoMinuteVersion: h.twoMinuteVersion,
      adherencePct: adh ? Math.round(adh.ratio * 100) : null,
      // Gentle note (M1): first unexcused consecutive miss, expected today.
      nmt: expectedToday && evaluation.lastMissWasUnexcused,
    };
  });

  const refineCandidate = evaluations.find(
    (e) => e.adherencePct !== null && e.adherencePct < ADHERENCE_REFINE_THRESHOLD * 100
  );
  const gentleCandidate = evaluations.find((e) => e.nmt);

  const trySend = async (
    kind: "refine" | "gentle" | "digest",
    build: () => { subject: string; html: string }
  ): Promise<void> => {
    if (await alreadySent(user.id, kind, today)) return;
    if ((await sentThisWeek(user.id)) >= 2) return; // cross-kind cap
    if (dryRun) {
      sent.push(`${kind} (dry-run)`);
      return;
    }
    const { subject, html } = build();
    const result = await sendEmail(user.email, subject, html);
    if (result.ok) {
      await markSent(user.id, kind, today);
      sent.push(kind);
    } else {
      Sentry.captureException(new Error(`Email send failed: ${result.error}`));
    }
  };

  // Priority order: refine > gentle > digest (ADR). First matching habit wins.
  if (refineCandidate) {
    await trySend("refine", () =>
      renderRefineEmail(
        {
          habitId: refineCandidate.habitId,
          behavior: refineCandidate.behavior,
          adherencePct: refineCandidate.adherencePct ?? 0,
          suggestedReason: "too hard",
        },
        base
      )
    );
    return sent;
  }

  if (gentleCandidate) {
    await trySend("gentle", () =>
      renderGentleEmail(gentleCandidate.behavior, gentleCandidate.twoMinuteVersion, base)
    );
    return sent;
  }

  if (user.digestEnabled) {
    const todayHabits = habits
      .filter((h) => (weekdayBit(today) & h.daysOfWeek) !== 0)
      .map((h) => ({ statement: `I will ${h.behavior} at ${h.time} ${h.location}.` }));
    if (todayHabits.length > 0) {
      await trySend("digest", () => renderDigestEmail(todayHabits, base));
    }
  }

  return sent;
}

async function runJob(request: Request): Promise<NextResponse> {
  if (!(await guard(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const dryRun = url.searchParams.get("dryRun") === "1";
  const onlyUserId = url.searchParams.get("userId");

  const base = appUrl(request.url);
  const now = new Date();
  const users = await prisma.user.findMany({
    where: {
      unsubscribed: false,
      ...(onlyUserId ? { id: onlyUserId } : {}),
    },
    select: { id: true, email: true, timezone: true, digestEnabled: true, sendHour: true },
  });

  const results: { userId: string; sent: string[]; error?: string }[] = [];
  for (const user of users) {
    try {
      const sent = await processUser(user, now, base, dryRun);
      results.push({ userId: user.id, sent });
    } catch (e) {
      Sentry.captureException(e);
      results.push({ userId: user.id, sent: [], error: e instanceof Error ? e.message : "failed" });
    }
  }

  return NextResponse.json({
    ranAt: now.toISOString(),
    dryRun,
    usersProcessed: results.length,
    results,
  });
}

export async function POST(request: Request) {
  return runJob(request);
}

export async function GET(request: Request) {
  return runJob(request);
}

// Session-authenticated dry-run for the dogfooding developer: /api/jobs/email
// with dryRun=1 works via CRON_SECRET, but this lets a signed-in user dry-run
// their own account without the secret (handy before Resend domain setup).
export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const base = appUrl(request.url);
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, timezone: true, digestEnabled: true, sendHour: true },
  });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const sent = await processUser(user, new Date(), base, true);
  return NextResponse.json({ dryRun: true, results: [{ userId: user.id, sent }] });
}
