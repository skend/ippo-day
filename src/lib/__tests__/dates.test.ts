import { describe, it, expect } from "vitest";
import {
  toDayKey, addDays, diffDays, weekdayBit, weekStartKey, isValidDayKey, rangeKeys,
} from "../dates";

// Some minimal environments (e.g. sandboxes) ship Node without ICU timezone
// data, where Intl ignores the timeZone option. Skip tz-math tests there —
// they run for real wherever Intl works (dev machines, Vercel).
const TZ_SUPPORT = (() => {
  try {
    return (
      new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(
        new Date("2026-12-22T09:30:00.000Z")
      ) === "2026-12-21"
    );
  } catch {
    return false;
  }
})();

// A fixed instant where it is 2026-12-21 in Los Angeles (UTC-8) but
// 2026-12-22 in Auckland (UTC+13). This is the day-boundary workhorse.
const EVE_UTC = new Date("2026-12-22T09:30:00.000Z"); // 01:30 LA (Dec 21) / 22:30 Auckland (Dec 22)
const LA = "America/Los_Angeles";
const AUCKLAND = "Pacific/Auckland";

describe("toDayKey (user-local calendar date)", () => {
  it.skipIf(!TZ_SUPPORT)("lands a 9pm UTC check-in on the correct local day in UTC-8", () => {
    // 2026-12-22T09:30Z = Dec 21 17:30 in LA → day key Dec 21, NOT Dec 22.
    expect(toDayKey(EVE_UTC, LA)).toBe("2026-12-21");
  });

  it.skipIf(!TZ_SUPPORT)("lands the same instant on the next day in UTC+13", () => {
    expect(toDayKey(EVE_UTC, AUCKLAND)).toBe("2026-12-22");
  });

  it("uses UTC directly for the UTC zone", () => {
    expect(toDayKey(EVE_UTC, "UTC")).toBe("2026-12-22");
  });
});

describe("addDays / diffDays / rangeKeys", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(diffDays("2026-12-20", "2027-01-03")).toBe(14);
  });

  it("ranges inclusively", () => {
    expect(rangeKeys("2026-12-29", "2027-01-02")).toHaveLength(5);
  });
});

describe("weekdayBit (1=Mon … 64=Sun)", () => {
  it("maps the week correctly", () => {
    expect(weekdayBit("2026-12-21")).toBe(1); // Monday
    expect(weekdayBit("2026-12-27")).toBe(64); // Sunday
    expect(weekdayBit("2026-12-25")).toBe(16); // Friday
  });
});

describe("weekStartKey (Monday-start)", () => {
  it("maps any day of the week to its Monday", () => {
    expect(weekStartKey("2026-12-27")).toBe("2026-12-21"); // Sunday → Monday
    expect(weekStartKey("2026-12-21")).toBe("2026-12-21");
  });
});

describe("isValidDayKey", () => {
  it("accepts only strict YYYY-MM-DD", () => {
    expect(isValidDayKey("2026-12-21")).toBe(true);
    expect(isValidDayKey("2026-13-01")).toBe(false);
    expect(isValidDayKey("not-a-date")).toBe(false);
    expect(isValidDayKey(42)).toBe(false);
  });
});
