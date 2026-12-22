// Implementation-intention assembly: "I will {behavior} at {time} in {location}."
// The statement is RENDERED from structured fields, never stored as one string
// (ADR data model: behavior/time/location are separate columns).

export const DAYS = [
  { bit: 1, label: "Mon", short: "M" },
  { bit: 2, label: "Tue", short: "T" },
  { bit: 4, label: "Wed", short: "W" },
  { bit: 8, label: "Thu", short: "T" },
  { bit: 16, label: "Fri", short: "F" },
  { bit: 32, label: "Sat", short: "S" },
  { bit: 64, label: "Sun", short: "S" },
] as const;

// Stacked form: "After I {anchor behavior}, I will {behavior}."
export function stackedStatement(anchorBehavior: string, behavior: string): string {
  return `After I ${anchorBehavior}, I will ${behavior}.`;
}

export function habitStatement(behavior: string, time: string, location: string): string {
  // If the location already starts with a preposition, use it as-is;
  // otherwise default to "in" (the book's canonical phrasing).
  const loc = /^(in|on|at|by|around|near|during|outside|inside)\b/i.test(location.trim())
    ? location.trim()
    : `in ${location.trim()}`;
  return `I will ${behavior} at ${time} ${loc}.`;
}

export function cadenceLabel(daysOfWeek: number): string {
  if (daysOfWeek === 127) return "Every day";
  if (daysOfWeek === 31) return "Weekdays";
  if (daysOfWeek === 96) return "Weekends";
  const days = DAYS.filter((d) => daysOfWeek & d.bit).map((d) => d.label);
  if (days.length <= 2) {
    // Display unit follows cadence (ADR M1): days for daily, weeks for ≤2×/week
    return `${days.join(" & ")} (weekly)`;
  }
  return days.join(" · ");
}

// 1 = Monday … 7 = Sunday, per the bitmask convention (bit = 1 << (weekdayIndex)).
export function bitForWeekday(weekday: number): number {
  // JS getDay(): 0=Sun…6=Sat → map to our Mon-first bitmask
  return 1 << ((weekday + 6) % 7);
}
