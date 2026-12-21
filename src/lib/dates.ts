// ── Time utilities (ADR Semantics → Time) ───────────────────────────────────
// Day keys are YYYY-MM-DD **in the user's timezone**. Entry.date is stored as
// UTC midnight of the user-local calendar date. All functions are pure and
// unit-testable; no Date.now() anywhere — callers pass the reference time.

export function toDayKey(date: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function todayKey(timeZone: string, now: Date = new Date()): string {
  return toDayKey(now, timeZone);
}

// Stored form of a day key: UTC midnight of the user-local calendar date.
export function dayKeyToStoredDate(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`);
}

export function storedDateToDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(key: string, n: number): string {
  const d = dayKeyToStoredDate(key);
  d.setUTCDate(d.getUTCDate() + n);
  return storedDateToDayKey(d);
}

export function diffDays(from: string, to: string): number {
  return Math.round(
    (dayKeyToStoredDate(to).getTime() - dayKeyToStoredDate(from).getTime()) / 86_400_000
  );
}

export function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// Inclusive range of day keys.
export function rangeKeys(startKey: string, endKey: string): string[] {
  const out: string[] = [];
  for (let k = startKey; compareKeys(k, endKey) <= 0; k = addDays(k, 1)) {
    out.push(k);
  }
  return out;
}

// 1 = Monday … 64 = Sunday (the Habit.daysOfWeek bitmask convention).
export function weekdayBit(key: string): number {
  const js = dayKeyToStoredDate(key).getUTCDay(); // 0 = Sun … 6 = Sat
  return 1 << ((js + 6) % 7);
}

// Monday-start week containing `key`.
export function weekStartKey(key: string): string {
  const bit = weekdayBit(key);
  // bit 1=Mon … 64=Sun → offset back to Monday
  const offset = Math.log2(bit);
  return addDays(key, -offset);
}

// isValidDayKey: strict YYYY-MM-DD.
export function isValidDayKey(key: unknown): key is string {
  return (
    typeof key === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(key) &&
    !Number.isNaN(dayKeyToStoredDate(key).getTime())
  );
}
