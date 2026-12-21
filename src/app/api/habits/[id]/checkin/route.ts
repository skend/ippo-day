import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  todayKey, addDays, isValidDayKey, dayKeyToStoredDate, compareKeys,
} from "@/lib/dates";
import { storedDateToDayKey } from "@/lib/dates";

// POST /api/habits/[id]/checkin
// Body: { dateKey?: string (backfill target, default today), twoMinuteOnly?: boolean }
// Semantics (ADR): any completed day counts FULLY — twoMinuteOnly is a display
// label. Backfill limited to [today−3, today] in the user's timezone; the
// @@unique([habitId, date]) constraint makes retries idempotent.
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const habit = await prisma.habit.findUnique({ where: { id } });
  if (!habit || habit.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as
    | { dateKey?: unknown; twoMinuteOnly?: unknown }
    | null;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  const tz = user?.timezone ?? "UTC";
  const today = todayKey(tz);

  let dateKey: string;
  if (body?.dateKey === undefined || body?.dateKey === null) {
    dateKey = today;
  } else if (isValidDayKey(body.dateKey)) {
    dateKey = body.dateKey;
  } else {
    return NextResponse.json({ error: "Invalid dateKey" }, { status: 400 });
  }

  // Backfill window (ADR): [today−3, today].
  const earliest = addDays(today, -3);
  if (compareKeys(dateKey, earliest) < 0 || compareKeys(dateKey, today) > 0) {
    return NextResponse.json(
      { error: `dateKey must be between ${earliest} and ${today}` },
      { status: 400 }
    );
  }

  const twoMinuteOnly = body?.twoMinuteOnly === true;
  const backfilled = compareKeys(dateKey, today) !== 0;

  const entry = await prisma.entry.upsert({
    where: { habitId_date: { habitId: id, date: dayKeyToStoredDate(dateKey) } },
    create: {
      habitId: id,
      date: dayKeyToStoredDate(dateKey),
      completed: true,
      twoMinuteOnly,
      backfilled,
    },
    update: { completed: true, twoMinuteOnly, backfilled },
  });

  return NextResponse.json({
    ok: true,
    dateKey: storedDateToDayKey(entry.date),
    twoMinuteOnly: entry.twoMinuteOnly,
  });
}

// DELETE /api/habits/[id]/checkin?dateKey=YYYY-MM-DD — accidental check-in undo.
// Same 3-day window discipline as POST; idempotent (deleteMany).
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const habit = await prisma.habit.findUnique({ where: { id } });
  if (!habit || habit.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  const tz = user?.timezone ?? "UTC";
  const today = todayKey(tz);

  const dateParam = new URL(request.url).searchParams.get("dateKey") ?? today;
  if (!isValidDayKey(dateParam)) {
    return NextResponse.json({ error: "Invalid dateKey" }, { status: 400 });
  }
  const earliest = addDays(today, -3);
  if (compareKeys(dateParam, earliest) < 0 || compareKeys(dateParam, today) > 0) {
    return NextResponse.json(
      { error: `dateKey must be between ${earliest} and ${today}` },
      { status: 400 }
    );
  }

  await prisma.entry.deleteMany({
    where: { habitId: id, date: dayKeyToStoredDate(dateParam) },
  });

  return NextResponse.json({ ok: true });
}
