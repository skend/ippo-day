import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getHabitDays } from "@/lib/progress-data";
import { evaluateHabit, adherence, streakDisplay, type EntryFlag } from "@/lib/streaks";
import { todayKey, storedDateToDayKey, compareKeys } from "@/lib/dates";
import { cadenceLabel } from "@/lib/habit-statement";
import HabitHeatmap from "@/components/habit-heatmap";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export const instant = false;

export default async function HabitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");
  const { id } = await params;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/signin");

  const habit = await prisma.habit.findFirst({
    where: { id, userId: user.id },
    include: { refinements: { orderBy: { createdAt: "desc" } } },
  });
  if (!habit) notFound();

  const data = await getHabitDays(user.id, habit.id, user.timezone, 52);
  if (!data) notFound();

  const today = todayKey(user.timezone);
  const anchorCandidate = storedDateToDayKey(habit.createdAt);
  const anchor = compareKeys(anchorCandidate, today) > 0 ? today : anchorCandidate;
  const lookback = compareKeys(addDaysSafe(today, -60), anchor) > 0 ? addDaysSafe(today, -60) : anchor;
  const entryRows = await prisma.entry.findMany({
    where: { habitId: habit.id, date: { gte: new Date(`${lookback}T00:00:00.000Z`) } },
    select: { date: true, completed: true, twoMinuteOnly: true, backfilled: true },
  });
  const entryMap: Map<string, EntryFlag> = new Map();
  for (const e of entryRows) {
    const key = storedDateToDayKey(e.date);
    if (compareKeys(key, today) > 0) continue;
    entryMap.set(key, { completed: e.completed, twoMinuteOnly: e.twoMinuteOnly, backfilled: e.backfilled });
  }
  const schedule = { daysOfWeek: habit.daysOfWeek, anchorKey: anchor };
  const evaluation = evaluateHabit(schedule, entryMap, today);
  const adh = adherence(schedule, entryMap, today);
  const streak = streakDisplay(evaluation.currentStreak, habit.daysOfWeek);

  return (
    <div>
      <Link href="/habits" className="text-xs text-neutral-400 hover:underline">← All habits</Link>

      <div className="mb-1 mt-3 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          I will {habit.behavior} at {habit.time} {habit.location}.
        </h1>
        {habit.status !== "ACTIVE" && (
          <Badge variant="outline" className="lowercase">{habit.status.toLowerCase()}</Badge>
        )}
      </div>
      <p className="text-sm text-neutral-500">
        I&apos;m becoming {habit.identity} · {cadenceLabel(habit.daysOfWeek)} · v{habit.version}
      </p>

      {/* Stats strip */}
      <div className="my-5 flex flex-wrap gap-x-6 gap-y-1 rounded-xl border border-neutral-100 px-4 py-3 text-sm">
        <span>streak <strong>{streak.value} {streak.unit}{streak.value === 1 ? "" : "s"}</strong></span>
        <span>best <strong>{streakDisplay(evaluation.bestStreak, habit.daysOfWeek).value}</strong></span>
        <span>this week <strong>{weekCount(entryMap, habit.daysOfWeek, today)}</strong></span>
        <span>adherence <strong>{adh ? `${Math.round(adh.ratio * 100)}%` : "warming up"}</strong></span>
        <span>votes <strong>{entryRows.filter((e) => e.completed).length}</strong> (60d)</span>
      </div>

      {/* Per-habit heatmap */}
      <div className="rounded-2xl border border-neutral-100 bg-white p-4">
        <h2 className="mb-3 text-sm font-medium text-neutral-700">Every square is a day&apos;s vote</h2>
        <HabitHeatmap days={data.days} />
      </div>

      {/* Evolution teaser (full timeline is post-MVP) */}
      <div className="mt-6">
        <h2 className="mb-2 text-sm font-medium text-neutral-700">Evolution</h2>
        {habit.refinements.length === 0 ? (
          <p className="rounded-lg border border-dashed border-neutral-200 px-4 py-3 text-sm text-neutral-400">
            Version 1, unrefined so far. When this habit isn&apos;t sticking, the app
            will suggest refining it — and each rewrite will be recorded here.
          </p>
        ) : (
          <ol className="space-y-2">
            {habit.refinements.map((r) => (
              <li key={r.id} className="rounded-lg border border-neutral-100 px-4 py-3 text-sm">
                <span className="font-medium">v{r.versionAfter}</span>{" "}
                <Badge variant="outline" className="ml-1 text-xs lowercase">{r.reason.toLowerCase().replace(/_/g, " ")}</Badge>
                <span className="ml-2 text-neutral-400">
                  {r.createdAt.toISOString().slice(0, 10)}
                </span>
                {r.note && <p className="mt-1 text-neutral-600">{r.note}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* EPIC-08 wires the real refinement wizard; handoff placeholder for now */}
      <Link
        href={`/habits/${habit.id}/refine`}
        className={buttonVariants({ variant: "outline" }) + " mt-6"}
      >
        Refine this habit
      </Link>
    </div>
  );
}

function addDaysSafe(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function weekCount(entryMap: Map<string, EntryFlag>, daysOfWeek: number, today: string): string {
  // Monday-start week
  const d = new Date(`${today}T00:00:00.000Z`);
  const offset = (d.getUTCDay() + 6) % 7;
  const monday = addDaysSafe(today, -offset);
  let completed = 0;
  let expected = 0;
  const first = new Date(`${monday}T00:00:00.000Z`);
  for (let i = 0; i < 7; i++) {
    const dd = new Date(first);
    dd.setUTCDate(dd.getUTCDate() + i);
    const key = dd.toISOString().slice(0, 10);
    const bit = 1 << ((dd.getUTCDay() + 6) % 7);
    if ((bit & daysOfWeek) === 0) continue;
    expected += 1;
    if (entryMap.get(key)?.completed) completed += 1;
  }
  return `${completed}/${expected}`;
}
