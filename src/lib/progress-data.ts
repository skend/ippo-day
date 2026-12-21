// Server-side assembly for the progress block field ("vote ledger").
// One row per calendar day over the requested window; per-day completion
// ratio aggregated across ALL habits that existed (any status) that day.

import { prisma } from "@/lib/prisma";
import {
  todayKey, weekStartKey, addDays, rangeKeys,
  storedDateToDayKey, compareKeys,
} from "@/lib/dates";
import { evaluateHabit, type EntryFlag } from "@/lib/streaks";

export type ProgressDay = {
  key: string;
  expected: number;
  completed: number;
  excused: number;
  /** completed/expected, or null when nothing was scheduled (incl. before first habit) */
  score: number | null;
  /** true when everything scheduled that day was flexed */
  allFlexed: boolean;
};

export type ProgressData = {
  days: ProgressDay[]; // chronological, starts on a Monday
  weeks: number;
};

export async function getProgressData(
  userId: string,
  timezone: string,
  weeks = 52
): Promise<ProgressData> {
  const today = todayKey(timezone);
  const gridStart = addDays(weekStartKey(today), -((weeks - 1) * 7));

  // Archived habits still count on the days they existed (archivedAt bounds them).
  const habits = await prisma.habit.findMany({
    where: { userId },
    select: { id: true, daysOfWeek: true, createdAt: true, pausedAt: true, pausedUntil: true, archivedAt: true },
  });

  const entries = await prisma.entry.findMany({
    where: { habit: { userId }, date: { gte: new Date(`${gridStart}T00:00:00.000Z`) } },
    select: { habitId: true, date: true, completed: true, twoMinuteOnly: true, backfilled: true },
  });

  const entriesByHabit = new Map<string, Map<string, EntryFlag>>();
  for (const e of entries) {
    const key = storedDateToDayKey(e.date);
    if (compareKeys(key, today) > 0) continue;
    let m = entriesByHabit.get(e.habitId);
    if (!m) entriesByHabit.set(e.habitId, (m = new Map()));
    m.set(key, {
      completed: e.completed,
      twoMinuteOnly: e.twoMinuteOnly,
      backfilled: e.backfilled,
    });
  }

  const aggregate = new Map<string, { expected: number; completed: number; excused: number }>();
  for (const h of habits) {
    const schedule = habitScheduleFrom(h, gridStart, today);
    if (!schedule) continue;
    const end = effectiveToday(schedule, today);
    if (compareKeys(end, schedule.anchorKey) < 0) continue;
    const evaluation = evaluateHabit(schedule, entriesByHabit.get(h.id) ?? new Map(), end);
    for (const key of evaluation.expectedDates) {
      const agg = aggregate.get(key) ?? { expected: 0, completed: 0, excused: 0 };
      const state = evaluation.states.get(key);
      agg.expected += 1;
      if (state === "completed") agg.completed += 1;
      if (state === "excused") agg.excused += 1;
      aggregate.set(key, agg);
    }
  }

  const days: ProgressDay[] = rangeKeys(gridStart, today).map((key) => {
    const agg = aggregate.get(key);
    const expected = agg?.expected ?? 0;
    const completed = agg?.completed ?? 0;
    const excused = agg?.excused ?? 0;
    return {
      key,
      expected,
      completed,
      excused,
      score: expected > 0 ? completed / expected : null,
      allFlexed: expected > 0 && excused === expected && completed === 0,
    };
  });

  return { days, weeks };
}

export type HabitWithScheduleFields = {
  id: string;
  daysOfWeek: number;
  createdAt: Date;
  pausedAt: Date | null;
  pausedUntil: Date | null;
  archivedAt?: Date | null;
};

// Per-habit schedule for the engine; null when the habit starts after `today`.
function habitScheduleFrom(
  h: HabitWithScheduleFields,
  rangeStart: string,
  today: string
) {
  const anchorStored = storedDateToDayKey(h.createdAt);
  const anchor = compareKeys(anchorStored, rangeStart) > 0 ? anchorStored : rangeStart;
  if (compareKeys(anchor, today) > 0) return null;
  return {
    daysOfWeek: h.daysOfWeek,
    anchorKey: anchor,
    pausedAtKey: h.pausedAt ? storedDateToDayKey(h.pausedAt) : null,
    pausedUntilKey: h.pausedUntil ? storedDateToDayKey(h.pausedUntil) : null,
    // Archived habits count only up to their archive day.
    archivedAtKey: h.archivedAt ? storedDateToDayKey(h.archivedAt) : null,
  };
}

function effectiveToday(
  schedule: ReturnType<typeof habitScheduleFrom>,
  today: string
): string {
  const end = schedule?.archivedAtKey;
  return end && compareKeys(end, today) < 0 ? end : today;
}

// Per-habit day states for the habit-detail heatmap.
export type HabitDayColor =
  | "completed" | "missed" | "flexed" | "pending" | "none";

export async function getHabitDays(
  userId: string,
  habitId: string,
  timezone: string,
  weeks = 52
): Promise<{ days: { key: string; color: HabitDayColor }[]; today: string } | null> {
  const habit = await prisma.habit.findFirst({
    where: { id: habitId, userId },
    select: { id: true, daysOfWeek: true, createdAt: true, pausedAt: true, pausedUntil: true },
  });
  if (!habit) return null;

  const today = todayKey(timezone);
  const gridStart = addDays(weekStartKey(today), -((weeks - 1) * 7));
  const schedule = habitScheduleFrom(habit, gridStart, today);

  const entries = await prisma.entry.findMany({
    where: { habitId, date: { gte: new Date(`${gridStart}T00:00:00.000Z`) } },
    select: { date: true, completed: true, twoMinuteOnly: true, backfilled: true },
  });
  const entryMap: Map<string, EntryFlag> = new Map();
  for (const e of entries) {
    const key = storedDateToDayKey(e.date);
    if (compareKeys(key, today) > 0) continue;
    entryMap.set(key, {
      completed: e.completed,
      twoMinuteOnly: e.twoMinuteOnly,
      backfilled: e.backfilled,
    });
  }

  const colorFor = new Map<string, HabitDayColor>();
  if (schedule) {
    const end = effectiveToday(schedule, today);
    const evaluation = evaluateHabit(schedule, entryMap, end);
    for (const key of evaluation.expectedDates) {
      const state = evaluation.states.get(key);
      colorFor.set(key, state === "completed" ? "completed" : state === "excused" ? "flexed" : state === "pending" ? "pending" : "missed");
    }
  }

  return {
    today,
    days: rangeKeys(gridStart, today).map((key) => ({
      key,
      color: colorFor.get(key) ?? "none",
    })),
  };
}
