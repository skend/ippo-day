// Plateau of Latent Potential data (EPIC-09): cumulative identity votes over
// time. One series per identity, one point per day, today at the right edge.
// Votes = completed check-ins (2-minute days count fully; flexed don't).

import { prisma } from "@/lib/prisma";
import { todayKey, weekStartKey, addDays, rangeKeys, compareKeys } from "@/lib/dates";
import { loadEntryFlags } from "@/lib/entry-store";

export type PlateauSeries = {
  identity: string;
  total: number;
  points: { key: string; v: number }[]; // cumulative, one per day, chronological
};

export type PlateauData = {
  series: PlateauSeries[];
  totalVotes: number;
  today: string;
};

export async function getPlateauData(
  userId: string,
  timezone: string,
  weeks = 12
): Promise<PlateauData> {
  const today = todayKey(timezone);
  const start = addDays(weekStartKey(today), -((weeks - 1) * 7));

  const habits = await prisma.habit.findMany({
    where: { userId, status: { not: "ARCHIVED" } },
    select: { id: true, identity: true },
  });
  const identityByHabit = new Map(habits.map((h) => [h.id, h.identity]));

  const entriesByHabit = await loadEntryFlags(habits.map((h) => h.id), start);

  // votes per (day, identity)
  const votes = new Map<string, Map<string, number>>(); // dayKey → identity → count
  const identities = new Set<string>();
  for (const [habitId, entryMap] of entriesByHabit) {
    const identity = identityByHabit.get(habitId) ?? "unknown";
    identities.add(identity);
    for (const [key, flag] of entryMap) {
      if (!flag.completed) continue;
      if (compareKeys(key, today) > 0) continue;
      if (compareKeys(key, start) < 0) continue;
      const day = votes.get(key) ?? new Map<string, number>();
      day.set(identity, (day.get(identity) ?? 0) + 1);
      votes.set(key, day);
    }
  }

  const days = rangeKeys(start, today);

  const series: PlateauSeries[] = [...identities].map((identity) => {
    let cumulative = 0;
    const points = days.map((key) => {
      cumulative += votes.get(key)?.get(identity) ?? 0;
      return { key, v: cumulative };
    });
    return { identity, total: cumulative, points };
  });
  series.sort((a, b) => b.total - a.total);

  return {
    series,
    totalVotes: series.reduce((n, s) => n + s.total, 0),
    today,
  };
}
