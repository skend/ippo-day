// DB access for the evaluation pipeline. Separated from evaluation.ts so the
// pure helpers stay importable in tests without a database.
import { prisma } from "@/lib/prisma";
import { storedDateToDayKey } from "@/lib/dates";
import type { EntryFlag } from "@/lib/streaks";

// Load entries for the given habits since a user-local day key, grouped as
// Map<habitId, Map<dayKey, EntryFlag>>. Future-dated entries are ignored.
export async function loadEntryFlags(habitIds: string[], since: string) {
  const byHabit = new Map<string, Map<string, EntryFlag>>();
  if (habitIds.length === 0) return byHabit;
  const rows = await prisma.entry.findMany({
    where: { habitId: { in: habitIds }, date: { gte: new Date(`${since}T00:00:00.000Z`) } },
    select: { habitId: true, date: true, completed: true, twoMinuteOnly: true, backfilled: true },
  });
  for (const row of rows) {
    const key = storedDateToDayKey(row.date);
    if (!byHabit.has(row.habitId)) byHabit.set(row.habitId, new Map());
    byHabit.get(row.habitId)!.set(key, {
      completed: row.completed,
      twoMinuteOnly: row.twoMinuteOnly,
      backfilled: row.backfilled,
    });
  }
  return byHabit;
}
