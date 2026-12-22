// Server-side assembly for the progress block field ("vote ledger") and the
// per-habit heatmap. Uses the shared evaluation pipeline.
//
// One row per calendar day over the requested window; per-day completion
// ratio aggregated across ALL habits that existed (any status) that day.
// Archived habits count only up to their archive day.

import { prisma } from "@/lib/prisma";
import { todayKey, weekStartKey, addDays, rangeKeys, compareKeys } from "@/lib/dates";
import { loadEntryFlags } from "@/lib/entry-store";
import { scheduleFor, effectiveToday, resolveCadences } from "@/lib/evaluation";
import { evaluateHabit } from "@/lib/streaks";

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
    select: {
      id: true, daysOfWeek: true, createdAt: true,
      pausedAt: true, pausedUntil: true, archivedAt: true, stackedAfterId: true,
    },
  });
  const cadences = resolveCadences(habits);

  const entriesByHabit = await loadEntryFlags(habits.map((h) => h.id), gridStart);

  const aggregate = new Map<string, { expected: number; completed: number; excused: number }>();
  for (const h of habits) {
    const schedule = scheduleFor({ ...h, daysOfWeek: cadences.get(h.id) ?? h.daysOfWeek }, gridStart, today);
    if (!schedule) continue;
    const end = effectiveToday(h.archivedAt, today);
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
    select: {
      id: true, daysOfWeek: true, createdAt: true,
      pausedAt: true, pausedUntil: true, archivedAt: true, stackedAfterId: true,
      stackedAfter: { select: { daysOfWeek: true, stackedAfterId: true } },
    },
  });
  if (!habit) return null;

  const today = todayKey(timezone);
  const gridStart = addDays(weekStartKey(today), -((weeks - 1) * 7));
  const effectiveDays =
    habit.stackedAfter?.daysOfWeek ?? habit.daysOfWeek; // single-level chains
  const schedule = scheduleFor({ ...habit, daysOfWeek: effectiveDays }, gridStart, today);

  const entryMap = (await loadEntryFlags([habitId], gridStart)).get(habitId) ?? new Map();

  const colorFor = new Map<string, HabitDayColor>();
  if (schedule) {
    const end = effectiveToday(habit.archivedAt, today);
    const evaluation = evaluateHabit(schedule, entryMap, end);
    for (const key of evaluation.expectedDates) {
      const state = evaluation.states.get(key);
      colorFor.set(
        key,
        state === "completed" ? "completed"
        : state === "excused" ? "flexed"
        : state === "pending" ? "pending"
        : "missed"
      );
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
