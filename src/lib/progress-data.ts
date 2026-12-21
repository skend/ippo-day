// Server-side assembly for the progress block field ("vote ledger").
// One row per calendar day over the requested window; per-day completion
// ratio aggregated across ALL habits that existed (any status) that day.

import { prisma } from "@/lib/prisma";
import {
  todayKey, weekdayBit, weekStartKey, addDays, rangeKeys,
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

  const habits = await prisma.habit.findMany({
    where: { userId, status: { not: "ARCHIVED" } },
    select: { id: true, daysOfWeek: true, createdAt: true, pausedAt: true, pausedUntil: true },
  });

  const lookbackStart = gridStart;
  const entries = await prisma.entry.findMany({
    where: { habit: { userId }, date: { gte: new Date(`${lookbackStart}T00:00:00.000Z`) } },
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

  const days: ProgressDay[] = rangeKeys(gridStart, today).map(() => ({
    key: "", expected: 0, completed: 0, excused: 0, score: null, allFlexed: false,
  }));
  const byKey = new Map(days.map((d) => [d.key, d]));
  // fill keys (rangeKeys is inclusive; days array built above with empty keys)
  const allKeys = rangeKeys(gridStart, today);
  for (let i = 0; i < allKeys.length; i++) {
    days[i].key = allKeys[i];
    byKey.set(allKeys[i], days[i]);
  }

  for (const h of habits) {
    const anchorStored = storedDateToDayKey(h.createdAt);
    const anchor = compareKeys(anchorStored, gridStart) > 0 ? anchorStored : gridStart;
    if (compareKeys(anchor, today) > 0) continue;
    const schedule = {
      daysOfWeek: h.daysOfWeek,
      anchorKey: anchor,
      pausedAtKey: h.pausedAt ? storedDateToDayKey(h.pausedAt) : null,
      pausedUntilKey: h.pausedUntil ? storedDateToDayKey(h.pausedUntil) : null,
    };
    const evaluation = evaluateHabit(schedule, entriesByHabit.get(h.id) ?? new Map(), today);
    for (const key of evaluation.expectedDates) {
      const day = byKey.get(key);
      if (!day) continue;
      const state = evaluation.states.get(key);
      day.expected += 1;
      if (state === "completed") day.completed += 1;
      if (state === "excused") day.excused += 1;
    }
  }

  for (const day of days) {
    day.score = day.expected > 0 ? day.completed / day.expected : null;
    day.allFlexed = day.expected > 0 && day.excused === day.expected && day.completed === 0;
  }

  return { days, weeks };
}
