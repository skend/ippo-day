// Server-side assembly for the Today view (EPIC-04).
// Uses the shared evaluation pipeline (src/lib/evaluation.ts).

import { prisma } from "@/lib/prisma";
import { todayKey, weekdayBit, compareKeys, addDays } from "@/lib/dates";
import { loadEntryFlags } from "@/lib/entry-store";
import { evaluateHabitRow, resolveCadences } from "@/lib/evaluation";
import { stackedStatement } from "@/lib/habit-statement";

export type TodayHabitState =
  | "completed"
  | "two-minute"
  | "pending"
  | "missed"       // kept for parity with the ADR status list
  | "no-cue-today";

export type TodayHabit = {
  id: string;
  stackedUnderId?: string;       // anchor habit id, when stacked
  stackedUnderBehavior?: string; // anchor behavior, for the stacked statement
  behavior: string;
  time: string;
  location: string;
  identity: string;
  statement: string;
  state: TodayHabitState;
  nmtWarning: boolean;          // never-miss-twice: last expected day missed
  currentStreak: { value: number; unit: "day" | "week" };
  thisWeek: { completed: number; expected: number };
  adherenceRatio: number | null;
  flexedThisWeek: number;
  backfillCandidates: { dateKey: string; label: string }[]; // missed within [today−3, today−1]
};

export type PausedHabit = {
  id: string;
  behavior: string;
  time: string;
  identity: string;
};

export type TodayData = {
  today: string;
  weekCompleted: number;
  weekExpected: number;
  identityVotes: { identity: string; votes: number }[];
  habits: TodayHabit[];
  paused: PausedHabit[];
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function weekdayLabel(key: string): string {
  return DAY_LABELS[new Date(`${key}T00:00:00.000Z`).getUTCDay()];
}

export async function getTodayData(userId: string, timezone: string): Promise<TodayData> {
  const today = todayKey(timezone);

  const habits = await prisma.habit.findMany({
    where: { userId, status: "ACTIVE" },
    orderBy: { time: "asc" }, // 24-hour strings sort lexicographically = cue order
  });
  const pausedHabits = await prisma.habit.findMany({
    where: { userId, status: "PAUSED" },
    orderBy: { time: "asc" },
  });

  const entryMapByHabit = await loadEntryFlags(
    habits.map((h) => h.id),
    addDays(today, -60)
  );

  const todayBit = weekdayBit(today);
  const cadences = resolveCadences(habits);

  const todayHabits: TodayHabit[] = habits.map((h) => {
    const bundle = evaluateHabitRow(
      { ...h, daysOfWeek: cadences.get(h.id) ?? h.daysOfWeek },
      entryMapByHabit.get(h.id) ?? new Map(),
      today,
      addDays(today, -60)
    );
    // ACTIVE habits always have a schedule (createdAt ≤ today).
    const evaluation = bundle!.evaluation;

    const expectedToday = (todayBit & h.daysOfWeek) !== 0;
    const entryMap = entryMapByHabit.get(h.id) ?? new Map();
    const entryToday = entryMap.get(today);
    let state: TodayHabitState;
    if (!expectedToday) {
      state = "no-cue-today";
    } else if (entryToday?.completed) {
      state = entryToday.twoMinuteOnly ? "two-minute" : "completed";
    } else {
      state = "pending";
    }

    const flexedThisWeek = evaluation.excusedDates.filter(
      (k) => compareKeys(k, addDays(today, -6)) >= 0
    ).length;

    const backfillCandidates = [-3, -2, -1]
      .map((n) => addDays(today, n))
      .filter((k) => (weekdayBit(k) & h.daysOfWeek) !== 0 && evaluation.states.get(k) === "missed")
      .map((k) => ({ dateKey: k, label: weekdayLabel(k) }));

    const anchor = h.stackedAfterId
      ? habits.find((a) => a.id === h.stackedAfterId)
      : undefined;

    return {
      id: h.id,
      stackedUnderId: anchor?.id,
      stackedUnderBehavior: anchor?.behavior,
      behavior: h.behavior,
      time: h.time,
      location: h.location,
      identity: h.identity,
      statement: anchor
        ? stackedStatement(anchor.behavior, h.behavior)
        : `I will ${h.behavior} at ${h.time} ${h.location}.`,
      state,
      nmtWarning: expectedToday ? evaluation.lastMissWasUnexcused : false,
      currentStreak: bundle!.streak,
      thisWeek: bundle!.week,
      adherenceRatio: bundle!.adherence?.ratio ?? null,
      flexedThisWeek,
      backfillCandidates,
    };
  });

  // Lead metrics: weekly X/Y across habits + identity votes this month.
  const weekCompleted = todayHabits.reduce((n, h) => n + h.thisWeek.completed, 0);
  const weekExpected = todayHabits.reduce((n, h) => n + h.thisWeek.expected, 0);

  const monthStart = `${today.slice(0, 7)}-01`;
  const monthEntries = await prisma.entry.findMany({
    where: {
      habit: { userId },
      completed: true,
      date: { gte: new Date(`${monthStart}T00:00:00.000Z`) },
    },
    select: { habit: { select: { identity: true } } },
  });
  const votes = new Map<string, number>();
  for (const e of monthEntries) {
    votes.set(e.habit.identity, (votes.get(e.habit.identity) ?? 0) + 1);
  }
  const identityVotes = [...votes.entries()]
    .map(([identity, v]) => ({ identity, votes: v }))
    .sort((a, b) => b.votes - a.votes);

  return {
    today,
    weekCompleted,
    weekExpected,
    identityVotes,
    habits: todayHabits,
    paused: pausedHabits.map((h) => ({
      id: h.id,
      behavior: h.behavior,
      time: h.time,
      identity: h.identity,
    })),
  };
}
