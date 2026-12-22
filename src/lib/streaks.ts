// ── Streak / flex / adherence engine (ADR Semantics, M1–M3) ─────────────────
// Pure functions: no DB, no Date.now(). Inputs are day keys and an entry map.
// Stacked habits (EPIC-10) are resolved by the CALLER via resolveCadences()
// (evaluation.ts) — the engine always receives the effective daysOfWeek.
//
// Encoded rules:
//  - Streak = consecutive EXPECTED days completed (not calendar days). (M1)
//  - Excused days are transparent: neither extend nor break. (M1)
//  - Display unit follows cadence: days for daily, weeks for ≤2×/week. (M1)
//  - Never-miss-twice = two consecutive UNEXCUSED expected misses; flex
//    applies first, NMT flags the first unexcused miss. (M1)
//  - Flex: max 1 auto-excused miss/week; NO flex for habits with ≤2
//    expected days/week (M1 exploit fix). Deriving happens here, not stored.
//  - Adherence window: from max(createdAt, lastRefinement) capped at 14 days,
//    minus paused days; cannot evaluate until ≥4 expected days exist. (M2)
//  - Backfills within the 3-day window restore the streak (M3a'); they are
//    excluded from never-miss-twice warnings (can't retroactively warn).

import {
  addDays,
  compareKeys,
  rangeKeys,
  weekdayBit,
  weekStartKey,
} from "./dates";

export type EntryFlag = {
  completed: boolean;
  twoMinuteOnly: boolean;
  backfilled: boolean;
};

export type HabitSchedule = {
  daysOfWeek: number;
  /** First day the habit's current version is measured from (creation or last refinement). */
  anchorKey: string;
  /** null = never paused */
  pausedAtKey?: string | null;
  /** null = indefinite pause (only meaningful while status is PAUSED) */
  pausedUntilKey?: string | null;
};

export type DayState =
  | "completed"       // full credit (2-min counts fully; twoMinuteOnly is a label)
  | "missed"          // expected, unexcused miss
  | "excused"         // flexed — transparent for streaks
  | "pending"         // today, not yet decided
  | "future";         // expected but after today

export type HabitEvaluation = {
  expectedDates: string[]; // within the evaluation range, minus paused days
  states: Map<string, DayState>; // by day key, for every expected date ≤ today
  currentStreak: number;   // completed days; excused/pending are transparent
  bestStreak: number;
  lastMissWasUnexcused: boolean; // never-miss-twice: warn before the 2nd miss
  missStreak: number;            // consecutive unexcused misses at the tail
  excusedDates: string[];
};

function popcount(n: number): number {
  let c = 0;
  while (n) {
    c += n & 1;
    n >>= 1;
  }
  return c;
}

// Flex exists only for habits with ≥3 expected days/week (ADR exploit fix).
export function flexAllowed(daysOfWeek: number): boolean {
  return popcount(daysOfWeek) > 2;
}

function isPausedOn(schedule: HabitSchedule, key: string): boolean {
  if (!schedule.pausedAtKey) return false;
  if (compareKeys(key, schedule.pausedAtKey) < 0) return false;
  if (schedule.pausedUntilKey && compareKeys(key, schedule.pausedUntilKey) > 0) return false;
  return true;
}

// Walk expected dates from anchor to `todayKey`, deriving flex excuses.
// Two misses in one week: the EARLIER one gets the flex (chronological),
// so a second miss in the same week is a real miss.
export function evaluateHabit(
  schedule: HabitSchedule,
  entries: Map<string, EntryFlag>,
  todayKey: string
): HabitEvaluation {
  const expected: string[] = [];
  const states = new Map<string, DayState>();
  const excusedDates: string[] = [];

  if (compareKeys(todayKey, schedule.anchorKey) < 0) {
    return {
      expectedDates: [], states, currentStreak: 0, bestStreak: 0,
      lastMissWasUnexcused: false, missStreak: 0, excusedDates,
    };
  }

  const flexBudget = flexAllowed(schedule.daysOfWeek);

  // Flex budget per Monday-start week.
  const flexUsedPerWeek = new Map<string, number>();

  for (const key of rangeKeys(schedule.anchorKey, todayKey)) {
    if ((weekdayBit(key) & schedule.daysOfWeek) === 0) continue; // not expected
    if (isPausedOn(schedule, key)) continue; // paused days are not expected (M2)
    expected.push(key);

    const entry = entries.get(key);
    if (entry?.completed) {
      states.set(key, "completed");
      continue;
    }
    if (compareKeys(key, todayKey) === 0) {
      states.set(key, "pending");
      continue;
    }

    // Missed — does the flex budget cover it?
    if (flexBudget) {
      const week = weekStartKey(key);
      const used = flexUsedPerWeek.get(week) ?? 0;
      if (used < 1) {
        flexUsedPerWeek.set(week, used + 1);
        states.set(key, "excused");
        excusedDates.push(key);
        continue;
      }
    }
    states.set(key, "missed");
  }

  // Walk backward ONCE for both metrics:
  //  - tailRun: consecutive completed at the tail (current streak) — frozen at
  //    the first miss encountered walking backward; excused/pending transparent.
  //  - bestStreak: longest completed run anywhere in the series.
  //  - missStreak: consecutive misses at the tail (before any completed day) —
  //    feeds never-miss-twice; frozen once any completed day is seen.
  let currentStreak = 0;
  let bestStreak = 0;
  let run = 0;
  let missStreak = 0;
  let tailRun: number | null = null;
  let tailCompletedSeen = false;
  for (let i = expected.length - 1; i >= 0; i--) {
    const key = expected[i];
    const state = states.get(key);
    if (state === "completed") {
      run += 1;
      bestStreak = Math.max(bestStreak, run);
      tailCompletedSeen = true; // missStreak frozen; NMT can no longer fire
    } else if (state === "excused" || state === "pending") {
      // transparent: neither extends nor breaks
    } else {
      // missed
      if (tailRun === null) tailRun = run; // capture the tail streak here
      run = 0;
      if (!tailCompletedSeen) missStreak += 1;
    }
  }
  currentStreak = tailRun ?? run; // never missed at all → the whole run
  // Never-miss-twice (M1): flex applies first; NMT fires on the FIRST
  // unexcused consecutive expected miss — i.e. the most recent non-transparent
  // state is a miss (warn before the 2nd miss happens).
  const lastMissWasUnexcused = missStreak >= 1;

  return {
    expectedDates: expected,
    states,
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    lastMissWasUnexcused,
    missStreak,
    excusedDates,
  };
}

// Adherence (M2): completed / expected over the window from the anchor,
// capped at 14 days, minus paused days. Returns null until ≥4 expected days.
export type Adherence = {
  windowStart: string;
  windowEnd: string;
  expected: number;
  completed: number;
  ratio: number; // 0..1
};

export const ADHERENCE_WINDOW_DAYS = 14;
export const ADHERENCE_MIN_EXPECTED = 4;
export const ADHERENCE_REFINE_THRESHOLD = 0.3;

export function adherence(
  schedule: HabitSchedule,
  entries: Map<string, EntryFlag>,
  todayKey: string
): Adherence | null {
  if (compareKeys(todayKey, schedule.anchorKey) < 0) return null;

  // Window: 14 days capped, BUT extend to 28 days when the 14-day window
  // yields fewer than ADHERENCE_MIN_EXPECTED expected days — otherwise
  // low-cadence habits (1×/week) could never be evaluated. (M2 amendment)
  const capStart = addDays(todayKey, -(ADHERENCE_WINDOW_DAYS - 1));
  let windowStart = compareKeys(capStart, schedule.anchorKey) > 0 ? capStart : schedule.anchorKey;

  const countExpected = (start: string): number =>
    evaluateHabit({ ...schedule, anchorKey: start }, entries, todayKey).expectedDates.length;

  if (countExpected(windowStart) < ADHERENCE_MIN_EXPECTED) {
    const extendedStart = addDays(todayKey, -27);
    const candidate = compareKeys(extendedStart, schedule.anchorKey) > 0 ? extendedStart : schedule.anchorKey;
    if (countExpected(candidate) >= ADHERENCE_MIN_EXPECTED) windowStart = candidate;
  }

  const evaluation = evaluateHabit({ ...schedule, anchorKey: windowStart }, entries, todayKey);
  const expected = evaluation.expectedDates.length;
  if (expected < ADHERENCE_MIN_EXPECTED) return null;

  let completed = 0;
  for (const key of evaluation.expectedDates) {
    if (evaluation.states.get(key) === "completed") completed += 1;
  }
  return {
    windowStart,
    windowEnd: todayKey,
    expected,
    completed,
    ratio: completed / expected,
  };
}

// "This week X/Y" — the lead UI metric. Y counts the FULL week (Mon-start);
// excused days count as not-completed here (ADR), but don't inflate Y.
export function thisWeekProgress(
  schedule: HabitSchedule,
  entries: Map<string, EntryFlag>,
  todayKey: string
): { completed: number; expected: number } {
  const weekStart = weekStartKey(todayKey);
  const weekEnd = addDays(weekStart, 6);
  const evaluation = evaluateHabit(
    { ...schedule, anchorKey: weekStart },
    entries,
    todayKey
  );
  const expectedInWeek = rangeKeys(weekStart, weekEnd).filter(
    (k) => (weekdayBit(k) & schedule.daysOfWeek) !== 0 && !isPausedOn(schedule, k)
  ).length;
  let completed = 0;
  for (const key of evaluation.expectedDates) {
    if (evaluation.states.get(key) === "completed") completed += 1;
  }
  return { completed, expected: expectedInWeek };
}

// Display unit follows cadence (M1): days for daily, weeks for ≤2×/week.
export function streakDisplay(
  streak: number,
  daysOfWeek: number
): { value: number; unit: "day" | "week" } {
  if (popcount(daysOfWeek) <= 2) {
    return { value: Math.floor(streak / 7), unit: "week" };
  }
  return { value: streak, unit: "day" };
}
