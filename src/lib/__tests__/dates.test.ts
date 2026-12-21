import { describe, it, expect } from "vitest";
import {
  toDayKey, addDays, diffDays, weekdayBit, weekStartKey, isValidDayKey, rangeKeys,
} from "../dates";

// A fixed instant where it is 2026-12-21 in Los Angeles (UTC-8, 23:30) but
// 2026-12-22 in Auckland (UTC+13, 20:30). This is the day-boundary workhorse.
const EVE_UTC = new Date("2026-12-22T07:30:00.000Z");
const LA = "America/Los_Angeles";
const AUCKLAND = "Pacific/Auckland";

describe("toDayKey (user-local calendar date)", () => {
  it("lands a 23:30 LA check-in on Dec 21 in UTC-8 (not UTC's Dec 22)", () => {
    expect(toDayKey(EVE_UTC, LA)).toBe("2026-12-21");
  });

  it("lands the same instant on the next day in UTC+13", () => {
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
