import { describe, it, expect } from "vitest";

// EPIC-04 replaces this with the real date/streak/adherence suite
// (tests land BEFORE the tracking UI ships, per ADR).
describe("smoke", () => {
  it("vitest is wired up", () => {
    expect(1 + 1).toBe(2);
  });
});
