// Server-side assembly for the Today view (EPIC-04).
// Pure engine (streaks.ts) + Prisma reads → per-habit evaluation payloads.

import { prisma } from "@/lib/prisma";
import {
  todayKey, weekdayBit, addDays, rangeKeys, storedDateToDayKey, compareKeys,
} from "@/lib/dates";
import {
  evaluateHabit, thisWeekProgress, adherence, streakDisplay,
  type EntryFlag,
} from "@/lib/streaks";

export type TodayHabitState =
  | "completed"
  | "two-minute"
  | "pending"
  | "missed"       // expected today, not yet done AND day's not the issue — kept for parity
  | "no-cue-today";

export type TodayHabit = {
  id: string;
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

  // Entries since a bounded lookback (60 days) — streak math clamps to the
  // anchor anyway; this bounds the query.
  const lookbackStart = addDays(today, -60);
  const entries = await prisma.entry.findMany({
    where: { habit: { userId }, date: { gte: new Date(`${lookbackStart}T00:00:00.000Z`) } },
    select: { habitId: true, date: true, completed: true, twoMinuteOnly: true, backfilled: true },
  });

  const entriesByHabit = new Map<string, Map<string, EntryFlag>>();
  for (const e of entries) {
    const key = storedDateToDayKey(e.date);
    if (compareKeys(key, today) > 0) continue; // ignore stray future entries
    let m = entriesByHabit.get(e.habitId);
    if (!m) entriesByHabit.set(e.habitId, (m = new Map()));
    m.set(key, {
      completed: e.completed,
      twoMinuteOnly: e.twoMinuteOnly,
      backfilled: e.backfilled,
    });
  }

  const todayBit = weekdayBit(today);

  const todayHabits: TodayHabit[] = habits.map((h) => {
    const anchorCandidate = storedDateToDayKey(h.createdAt);
    const anchor = compareKeys(anchorCandidate, today) > 0 ? today : anchorCandidate;
    const schedule = { daysOfWeek: h.daysOfWeek, anchorKey: anchor };
    const entryMap = entriesByHabit.get(h.id) ?? new Map<string, EntryFlag>();

    const evaluation = evaluateHabit(schedule, entryMap, today);
    const week = thisWeekProgress(schedule, entryMap, today);
    const adh = adherence(schedule, entryMap, today);
    const streak = streakDisplay(evaluation.currentStreak, h.daysOfWeek);

    const expectedToday = (todayBit & h.daysOfWeek) !== 0;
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

    const backfillCandidates = rangeKeys(addDays(today, -3), addDays(today, -1))
      .filter((k) => (weekdayBit(k) & h.daysOfWeek) !== 0 && evaluation.states.get(k) === "missed")
      .map((k) => ({ dateKey: k, label: weekdayLabel(k) }));

    return {
      id: h.id,
      behavior: h.behavior,
      time: h.time,
      location: h.location,
      identity: h.identity,
      statement: `I will ${h.behavior} at ${h.time} ${h.location}.`,
      state,
      nmtWarning: expectedToday ? evaluation.lastMissWasUnexcused : false,
      currentStreak: streak,
      thisWeek: week,
      adherenceRatio: adh?.ratio ?? null,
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
