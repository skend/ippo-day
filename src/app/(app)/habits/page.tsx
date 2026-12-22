import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { HabitCard } from "@/components/habit-cards";
import PlateauChart from "@/components/plateau-chart";
import { getPlateauData } from "@/lib/plateau-data";
import { adherence, type EntryFlag } from "@/lib/streaks";
import { todayKey, storedDateToDayKey, addDays, compareKeys } from "@/lib/dates";
import type { HabitSummary } from "@/app/actions/habits";

export const instant = false;

export default async function HabitsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const habits = await prisma.habit.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    include: { stackedAfter: { select: { behavior: true } } },
  });

  const toSummary = (h: (typeof habits)[number]): HabitSummary => ({
    id: h.id,
    behavior: h.behavior,
    time: h.time,
    location: h.location,
    identity: h.identity,
    twoMinuteVersion: h.twoMinuteVersion,
    reward: h.reward,
    bundleNote: h.bundleNote,
    environmentTweak: h.environmentTweak,
    daysOfWeek: h.daysOfWeek,
    version: h.version,
    status: h.status,
    publicToFriends: h.publicToFriends,
    stackedAfterId: h.stackedAfterId,
    stackedAfterBehavior: h.stackedAfter?.behavior ?? null,
  });

  const active = habits.filter((h) => h.status === "ACTIVE").map(toSummary);
  const paused = habits.filter((h) => h.status === "PAUSED").map(toSummary);
  const archived = habits.filter((h) => h.status === "ARCHIVED").map(toSummary);

  // Weekly scorecard (ADR 5.2/5.3): adherence per active habit; struggling
  // habits (<30%, evaluable) get a "what to change?" handoff to refinement.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, timezone: true },
  });
  const today = todayKey(user?.timezone ?? "UTC");
  const plateau = await getPlateauData(user!.id, user?.timezone ?? "UTC", 12);
  const lookback = addDays(today, -60);
  const scoreRows = await prisma.entry.findMany({
    where: { habit: { userId: user!.id }, date: { gte: new Date(`${lookback}T00:00:00.000Z`) } },
    select: { habitId: true, date: true, completed: true, twoMinuteOnly: true, backfilled: true },
  });
  const scoreEntries = new Map<string, Map<string, EntryFlag>>();
  for (const e of scoreRows) {
    const key = storedDateToDayKey(e.date);
    if (compareKeys(key, today) > 0) continue;
    let m = scoreEntries.get(e.habitId);
    if (!m) scoreEntries.set(e.habitId, (m = new Map()));
    m.set(key, { completed: e.completed, twoMinuteOnly: e.twoMinuteOnly, backfilled: e.backfilled });
  }

  const struggling = habits
    .filter((h) => h.status === "ACTIVE")
    .map((h) => ({
      id: h.id,
      behavior: h.behavior,
      adherence: adherence(
        { daysOfWeek: h.daysOfWeek, anchorKey: storedDateToDayKey(h.createdAt) },
        scoreEntries.get(h.id) ?? new Map(),
        today
      ),
    }))
    .filter((s) => s.adherence !== null && s.adherence.ratio < 0.3);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Habits</h1>
        <Link className={buttonVariants({ variant: "default" })} href="/habits/new">New habit</Link>
      </div>

      {habits.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 p-10 text-center">
          <p className="text-sm text-neutral-600">
            No habits yet. Create one with the wizard, or start from a well-formed sample.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link className={buttonVariants({ variant: "default" })} href="/habits/new">Create a habit</Link>
            <Link className={buttonVariants({ variant: "outline" })} href="/samples">Browse samples</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {plateau.totalVotes > 0 && (
            <section className="rounded-2xl border border-neutral-100 bg-white p-4">
              <h2 className="mb-3 text-sm font-medium text-neutral-700">The plateau of latent potential</h2>
              <PlateauChart data={plateau} />
            </section>
          )}

          {struggling.length > 0 && (
            <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h2 className="text-sm font-medium text-amber-800">Struggling habits</h2>
              <p className="mt-1 text-xs text-amber-700">
                Low adherence over your recent window — a good moment to refine rather than quit.
              </p>
              <ul className="mt-2 space-y-1">
                {struggling.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-amber-900">
                      {s.behavior} · {Math.round(s.adherence!.ratio * 100)}%
                    </span>
                    <Link
                      href={`/habits/${s.id}/refine?reason=TOO_HARD`}
                      className="text-xs font-medium text-amber-800 underline underline-offset-2"
                    >
                      what to change?
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-sm font-medium text-neutral-400 uppercase tracking-wide">Active ({active.length})</h2>
            {active.length > 0 ? (
              <div className="grid gap-2">{active.map((h) => <HabitCard key={h.id} habit={h} />)}</div>
            ) : (
              <p className="text-sm text-neutral-400">None — archive and pause live further down.</p>
            )}
          </section>
          {paused.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-medium text-neutral-400 uppercase tracking-wide">Paused ({paused.length})</h2>
              <div className="grid gap-2">{paused.map((h) => <HabitCard key={h.id} habit={h} />)}</div>
            </section>
          )}
          {archived.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-medium text-neutral-400 uppercase tracking-wide">Archived ({archived.length})</h2>
              <div className="grid gap-2">{archived.map((h) => <HabitCard key={h.id} habit={h} />)}</div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
