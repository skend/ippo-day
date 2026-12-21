import { describe, it, expect } from "vitest";
import { addDays } from "../dates";
import {
  evaluateHabit, adherence, thisWeekProgress, streakDisplay,
  flexAllowed, ADHERENCE_REFINE_THRESHOLD,
  type EntryFlag, type HabitSchedule,
} from "../streaks";

const DAILY = 127;
const MWF = 1 | 4 | 16; // Mon, Wed, Fri
const MONDAYS = 1;
const TODAY = "2026-12-21"; // a Monday
const done = (backfilled = false): EntryFlag => ({ completed: true, twoMinuteOnly: false, backfilled });
const daily: HabitSchedule = { daysOfWeek: DAILY, anchorKey: "2026-12-01" };

function completedSet(keys: string[], backfilledFrom?: string): Map<string, EntryFlag> {
  const m = new Map<string, EntryFlag>();
  for (const k of keys) {
    m.set(k, done(Boolean(backfilledFrom && k <= backfilledFrom)));
  }
  return m;
}

describe("streak = consecutive EXPECTED days (M1)", () => {
  it("daily habit: today completed extends; today pending is transparent", () => {
    // Dec 14–20 all done, today pending
    const entries = completedSet([
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
    const ev = evaluateHabit(daily, entries, TODAY);
    expect(ev.currentStreak).toBe(7);
    expect(ev.states.get(TODAY)).toBe("pending");
  });

  it("a single missed day breaks the streak", () => {
    const entries = completedSet(["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    entries.delete("2026-12-19"); // missed
    const ev = evaluateHabit(daily, entries, TODAY);
    expect(ev.currentStreak).toBe(1); // only Dec 20
    expect(ev.missStreak).toBe(0); // tail is completed — no NMT
  });

  it("Mon/Wed/Fri habit ignores non-expected days entirely", () => {
    // Week of Dec 14: Mon 14 ✓, Wed 16 ✓, Fri 18 ✓, Mon 21 pending
    const entries = completedSet(["2026-12-14", "2026-12-16", "2026-12-18"]);
    const ev = evaluateHabit({ daysOfWeek: MWF, anchorKey: "2026-12-14" }, entries, TODAY);
    expect(ev.currentStreak).toBe(3);
    // Tue Dec 15 must not appear as a state at all
    expect(ev.states.has("2026-12-15")).toBe(false);
  });
});

describe("flex days (derived, not stored)", () => {
  it("excuses the first miss of the week and keeps the streak transparent", () => {
    // Mon Dec 14 missed → flexed; Tue–Sun done; Monday today pending
    const entries = completedSet([
      "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
    const ev = evaluateHabit(daily, entries, TODAY);
    // Anchor is Dec 1: one flex per week — Nov30 week, Dec 7 week, Dec 14 week.
    expect(ev.excusedDates).toEqual(["2026-12-01", "2026-12-07", "2026-12-14"]);
    expect(ev.currentStreak).toBe(6); // Tue–Sun, through the flexed day
    expect(ev.missStreak).toBe(0);
  });

  it("NO flex for habits with ≤2 expected days/week (exploit fix)", () => {
    const schedule: HabitSchedule = { daysOfWeek: MONDAYS, anchorKey: "2026-12-07" };
    // Missed Dec 7 and Dec 14 — no flex exists; both are real misses
    const entries = new Map<string, EntryFlag>();
    const ev = evaluateHabit(schedule, entries, TODAY);
    expect(ev.excusedDates).toEqual([]);
    expect(ev.missStreak).toBe(2);
    expect(ev.lastMissWasUnexcused).toBe(true);
  });

  it("flexAllowed: 2×/week gets none, 3×/week gets one", () => {
    expect(flexAllowed(1 | 4)).toBe(false);
    expect(flexAllowed(MWF)).toBe(true);
  });

  it("second miss in the same week is a real miss (budget spent)", () => {
    // Tue Dec 15 missed (flexed), Wed Dec 16 missed → real miss
    const entries = completedSet(["2026-12-14", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    const ev = evaluateHabit(daily, entries, TODAY);
    expect(ev.excusedDates).toEqual(["2026-12-01", "2026-12-07", "2026-12-15"]);
    expect(ev.states.get("2026-12-16")).toBe("missed");
    expect(ev.currentStreak).toBe(4); // Dec 17–20
    expect(ev.missStreak).toBe(0);
  });

  it("new flex week resets the budget", () => {
    // Week of Dec 14: Tue flexed. Week of Dec 7: Mon flexed too.
    const entries = completedSet([
      "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13",
      "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
    const ev = evaluateHabit(daily, entries, TODAY);
    // Dec 1 and Dec 7 and Dec 14 are each their week's first miss → all flexed.
    expect(ev.excusedDates).toEqual(["2026-12-01", "2026-12-07", "2026-12-14"]);
  });
});

describe("never-miss-twice (M1: flex first, NMT on first unexcused miss)", () => {
  it("no warning when the flex absorbed the miss and later days recovered", () => {
    const entries = completedSet(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    entries.delete("2026-12-14");
    const ev = evaluateHabit(daily, entries, TODAY);
    // Dec 14 flexed (first miss of the week), Dec 15–20 done → tail completed
    expect(ev.lastMissWasUnexcused).toBe(false);
  });

  it("a recovered streak has no warning even with an old unexcused miss", () => {
    // Dec 14 missed (real — after flex on Dec 8 prev week? no, same-week rules)…
    // Use: Dec 13 (Sun) missed-real, Dec 14–20 all done, today pending.
    const entries = completedSet(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    const ev = evaluateHabit(
      { ...daily, anchorKey: "2026-12-07" },
      entries,
      TODAY
    );
    // Dec 7–12 done except… simpler: only Dec 14–20 done; Dec 7–12 flexed/missed.
    // Tail is completed (Dec 20) → missStreak frozen → no warning.
    expect(ev.lastMissWasUnexcused).toBe(false);
  });

  it("missStreak counts consecutive tail misses only", () => {
    // Dec 15–19 done; Dec 20 missed → tail miss = 1
    const entries = completedSet(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]);
    entries.delete("2026-12-14"); // flex absorbs Dec 14
    entries.delete("2026-12-20");
    const ev = evaluateHabit(daily, entries, TODAY);
    // Tail: Dec 20 missed, Dec 19 done → missStreak 1
    expect(ev.missStreak).toBe(1);
    expect(ev.lastMissWasUnexcused).toBe(true);
  });
});

describe("paused days (M2)", () => {
  it("paused spans are not expected and don't break streaks", () => {
    // Paused Dec 17–19; done before and after
    const entries = completedSet(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-20"]);
    const ev = evaluateHabit(
      { ...daily, pausedAtKey: "2026-12-17", pausedUntilKey: "2026-12-19" },
      entries,
      TODAY
    );
    expect(ev.states.has("2026-12-18")).toBe(false);
    // Dec 20, 16, 15, 14 are consecutive among EXPECTED days → streak 4.
    expect(ev.currentStreak).toBe(4);
    expect(ev.missStreak).toBe(0);
  });

  it("an indefinite pause excludes everything from pausedAt onward", () => {
    const entries = completedSet(["2026-12-14", "2026-12-15", "2026-12-16"]);
    const ev = evaluateHabit({ ...daily, pausedAtKey: "2026-12-17" }, entries, TODAY);
    expect(ev.currentStreak).toBe(3); // Dec 14–16; paused days transparent
  });
});

describe("adherence (M2)", () => {
  it("a 3-day-old daily habit cannot be evaluated (≥4 expected days)", () => {
    const schedule: HabitSchedule = { daysOfWeek: DAILY, anchorKey: "2026-12-19" };
    expect(adherence(schedule, new Map(), TODAY)).toBeNull();
  });

  it("a 4-day-old daily habit is evaluable", () => {
    const schedule: HabitSchedule = { daysOfWeek: DAILY, anchorKey: "2026-12-18" };
    const a = adherence(schedule, new Map(), TODAY);
    expect(a).not.toBeNull();
    expect(a!.expected).toBe(4);
    expect(a!.completed).toBe(0);
  });

  it("a 1×/week habit is measured against its expected days, not the calendar", () => {
    // 14-day window yields only 2 Mondays → window extends to 28 days (M2
    // amendment): Nov 24 – Dec 21 → Nov 30, Dec 7, 14, 21 = 4 expected days.
    // (Nov 23 falls one day outside the extended cap.)
    const schedule: HabitSchedule = { daysOfWeek: MONDAYS, anchorKey: "2026-11-23" };
    const a = adherence(schedule, new Map(), TODAY);
    expect(a!.expected).toBe(4);
    expect(a!.windowStart).toBe("2026-11-24");
  });

  it("window caps at 14 days", () => {
    const schedule: HabitSchedule = { daysOfWeek: DAILY, anchorKey: "2026-11-01" };
    const a = adherence(schedule, new Map(), TODAY);
    expect(a!.windowStart).toBe("2026-12-08"); // today − 13
    expect(a!.expected).toBe(14);
  });

  it("below threshold ratio signals refine; ≥4-day guard prevents day-3 nagging", () => {
    const schedule: HabitSchedule = { daysOfWeek: DAILY, anchorKey: "2026-12-18" };
    const a = adherence(schedule, new Map(), TODAY)!;
    expect(a.ratio < ADHERENCE_REFINE_THRESHOLD).toBe(true); // but only fires from Epic 8 with its caps
  });

  it("backfilled completions count toward adherence", () => {
    const schedule: HabitSchedule = { daysOfWeek: DAILY, anchorKey: "2026-12-18" };
    const entries = completedSet(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"]);
    const a = adherence(schedule, entries, TODAY)!;
    expect(a.completed).toBe(4);
    expect(a.ratio).toBe(1);
  });
});

describe("thisWeekProgress", () => {
  it("denominator is the full week; only this week's completions count", () => {
    // TODAY is Monday Dec 21 → this week is Dec 21–27. Last week's completions
    // must NOT count, and Monday-done must.
    const entries = completedSet([
      "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21",
    ]);
    const p = thisWeekProgress(daily, entries, TODAY);
    expect(p).toEqual({ completed: 1, expected: 7 });
  });

  it("MWF habit counts only its days", () => {
    const schedule: HabitSchedule = { daysOfWeek: MWF, anchorKey: "2026-12-14" };
    const p = thisWeekProgress(schedule, new Map(), TODAY);
    expect(p.expected).toBe(3); // Mon, Wed, Fri of this week
    expect(p.completed).toBe(0);
  });
});

describe("streakDisplay (M1: unit follows cadence)", () => {
  it("daily habits display days", () => {
    expect(streakDisplay(5, DAILY)).toEqual({ value: 5, unit: "day" });
  });

  it("≤2×/week habits display weeks", () => {
    expect(streakDisplay(21, MONDAYS)).toEqual({ value: 3, unit: "week" });
  });
});

describe("backfill (M3a′)", () => {
  it("backfills restore the streak (3-day window is the integrity control)", () => {
    // Dec 18 missed then backfilled; Dec 19, 20 done, today pending
    const entries = new Map<string, EntryFlag>();
    entries.set("2026-12-18", done(true)); // backfilled
    entries.set("2026-12-19", done());
    entries.set("2026-12-20", done());
    const ev = evaluateHabit(daily, entries, TODAY);
    expect(ev.currentStreak).toBe(3);
    expect(ev.states.get("2026-12-18")).toBe("completed");
  });
});

describe("sanity: addDays aligns with the test calendar", () => {
  it("TODAY − 13 is the 14-day cap start", () => {
    expect(addDays(TODAY, -13)).toBe("2026-12-08");
  });
});
