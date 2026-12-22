import { describe, it, expect } from "vitest";
import { resolveCadences, scheduleFor, effectiveToday } from "../evaluation";

type HabitRow = { id: string; daysOfWeek: number; stackedAfterId?: string | null };

describe("resolveCadences (EPIC-10 stacking)", () => {
  it("non-stacked habits keep their own cadence", () => {
    const habits: HabitRow[] = [{ id: "a", daysOfWeek: 127 }];
    expect(resolveCadences(habits).get("a")).toBe(127);
  });

  it("a stacked habit inherits its anchor's cadence", () => {
    const habits: HabitRow[] = [
      { id: "anchor", daysOfWeek: 31 },
      { id: "child", daysOfWeek: 127, stackedAfterId: "anchor" },
    ];
    expect(resolveCadences(habits).get("child")).toBe(31);
  });

  it("resolves transitively through stacks-on-stacks", () => {
    const habits: HabitRow[] = [
      { id: "root", daysOfWeek: 1 },
      { id: "mid", daysOfWeek: 127, stackedAfterId: "root" },
      { id: "leaf", daysOfWeek: 127, stackedAfterId: "mid" },
    ];
    const out = resolveCadences(habits);
    expect(out.get("mid")).toBe(1);
    expect(out.get("leaf")).toBe(1);
  });

  it("falls back to own cadence when the anchor isn't in the set", () => {
    const habits: HabitRow[] = [{ id: "child", daysOfWeek: 4, stackedAfterId: "missing" }];
    expect(resolveCadences(habits).get("child")).toBe(4);
  });

  it("survives cycles without hanging", () => {
    const habits: HabitRow[] = [
      { id: "a", daysOfWeek: 2, stackedAfterId: "b" },
      { id: "b", daysOfWeek: 2, stackedAfterId: "a" },
    ];
    expect(resolveCadences(habits).get("a")).toBe(2);
  });
});

describe("scheduleFor / effectiveToday helpers", () => {
  const TODAY = "2026-12-22";

  it("clamps the anchor to habit creation", () => {
    const s = scheduleFor(
      { daysOfWeek: 127, createdAt: new Date("2026-12-01T00:00:00.000Z") },
      "2026-12-08",
      TODAY
    );
    expect(s!.anchorKey).toBe("2026-12-08");
  });

  it("returns null when the habit starts after today", () => {
    const s = scheduleFor(
      { daysOfWeek: 127, createdAt: new Date("2026-12-25T00:00:00.000Z") },
      "2026-12-01",
      TODAY
    );
    expect(s).toBeNull();
  });

  it("archived habits evaluate only to their archive day", () => {
    expect(effectiveToday(new Date("2026-12-15T00:00:00.000Z"), TODAY)).toBe("2026-12-15");
    expect(effectiveToday(null, TODAY)).toBe(TODAY);
  });
});
