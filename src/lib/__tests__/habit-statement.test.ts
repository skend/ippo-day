import { describe, it, expect } from "vitest";
import { habitStatement, cadenceLabel, bitForWeekday } from "../habit-statement";

describe("habitStatement", () => {
  it("defaults to 'in' when the location has no preposition", () => {
    expect(habitStatement("meditate", "7:00am", "the kitchen chair")).toBe(
      "I will meditate at 7:00am in the kitchen chair."
    );
  });

  it("keeps a location's own preposition", () => {
    expect(habitStatement("do ten push-ups", "6:45am", "on the bedroom floor")).toBe(
      "I will do ten push-ups at 6:45am on the bedroom floor."
    );
    expect(habitStatement("read", "10:00pm", "in bed")).toBe(
      "I will read at 10:00pm in bed."
    );
    expect(habitStatement("record spending", "9:00pm", "at my desk")).toBe(
      "I will record spending at 9:00pm at my desk."
    );
  });

  it("is case-insensitive about the leading preposition", () => {
    expect(habitStatement("walk", "12:30pm", "Around the block")).toBe(
      "I will walk at 12:30pm Around the block."
    );
  });
});

describe("cadenceLabel", () => {
  it("labels daily and weekdays", () => {
    expect(cadenceLabel(127)).toBe("Every day");
    expect(cadenceLabel(31)).toBe("Weekdays");
    expect(cadenceLabel(96)).toBe("Weekends");
  });

  it("labels sparse cadences as weekly", () => {
    expect(cadenceLabel(1)).toBe("Mon (weekly)");
    expect(cadenceLabel(1 | 8)).toBe("Mon & Thu (weekly)");
  });
});

describe("bitForWeekday", () => {
  it("maps JS getDay() to the Mon-first bitmask", () => {
    expect(bitForWeekday(1)).toBe(1); // Monday
    expect(bitForWeekday(0)).toBe(64); // Sunday
    expect(bitForWeekday(6)).toBe(32); // Saturday
  });
});
