// ── Shared evaluation pipeline (single source of truth) ─────────────────────
// Every consumer (Today, Friends, the ledger, habit detail, the email job)
// previously re-implemented: fetch entries → group by habit → clamp the
// anchor → evaluate. This module is that pipeline, once.
//
// Conventions (ADR):
// - `since`/`today` are user-local calendar day keys (YYYY-MM-DD).
// - Anchor = max(createdAt, rangeStart), clamped to today.
// - Archived habits stop counting on their archive day.

import { compareKeys, storedDateToDayKey } from "@/lib/dates";
import {
  adherence, evaluateHabit, streakDisplay, thisWeekProgress,
  type Adherence, type EntryFlag, type HabitEvaluation, type HabitSchedule,
} from "@/lib/streaks";

export type ScheduleHabit = {
  daysOfWeek: number;
  createdAt: Date;
  pausedAt?: Date | null;
  pausedUntil?: Date | null;
  archivedAt?: Date | null;
};

// Anchor = max(createdAt, rangeStart), clamped to today. Null when the habit
// didn't exist within the window.
export function scheduleFor(
  habit: ScheduleHabit,
  rangeStart: string,
  today: string
): HabitSchedule | null {
  const createdKey = storedDateToDayKey(habit.createdAt);
  const anchor = compareKeys(createdKey, rangeStart) > 0 ? createdKey : rangeStart;
  if (compareKeys(anchor, today) > 0) return null;
  return {
    daysOfWeek: habit.daysOfWeek,
    anchorKey: anchor,
    pausedAtKey: habit.pausedAt ? storedDateToDayKey(habit.pausedAt) : null,
    pausedUntilKey: habit.pausedUntil ? storedDateToDayKey(habit.pausedUntil) : null,
  };
}

// Archived habits count only up to their archive day.
export function effectiveToday(archivedAt: Date | null | undefined, today: string): string {
  if (!archivedAt) return today;
  const end = storedDateToDayKey(archivedAt);
  return compareKeys(end, today) < 0 ? end : today;
}

// Habit stacking (EPIC-10): a stacked habit's expected days follow its
// anchor. Resolves transitively (stacks on stacks) with cycle protection;
// falls back to the habit's own cadence when the anchor isn't in the set.
export function resolveCadences<T extends { id: string; daysOfWeek: number; stackedAfterId?: string | null }>(
  habits: T[]
): Map<string, number> {
  const byId = new Map(habits.map((h) => [h.id, h]));
  const out = new Map<string, number>();
  for (const h of habits) {
    let days = h.daysOfWeek;
    let cur: T | undefined = h;
    const seen = new Set([h.id]);
    while (cur?.stackedAfterId && byId.has(cur.stackedAfterId) && !seen.has(cur.stackedAfterId)) {
      cur = byId.get(cur.stackedAfterId);
      if (!cur) break;
      seen.add(cur.id);
      days = cur.daysOfWeek;
    }
    out.set(h.id, days);
  }
  return out;
}

export type HabitBundle = {
  schedule: HabitSchedule;
  evaluation: HabitEvaluation;
  week: { completed: number; expected: number };
  adherence: Adherence | null;
  streak: { value: number; unit: "day" | "week" };
};

// Full bundle for one habit: evaluation + weekly progress + adherence + streak.
// rangeStart controls how far back the window reaches (callers pass their
// lookback horizon; the anchor still clamps to habit creation).
export function evaluateHabitRow(
  habit: ScheduleHabit,
  entries: Map<string, EntryFlag>,
  today: string,
  rangeStart: string
): HabitBundle | null {
  const schedule = scheduleFor(habit, rangeStart, today);
  if (!schedule) return null;
  const end = effectiveToday(habit.archivedAt, today);
  if (compareKeys(end, schedule.anchorKey) < 0) return null;
  const evaluation = evaluateHabit(schedule, entries, end);
  return {
    schedule,
    evaluation,
    week: thisWeekProgress(schedule, entries, today),
    adherence: adherence(schedule, entries, today),
    streak: streakDisplay(evaluation.currentStreak, habit.daysOfWeek),
  };
}
