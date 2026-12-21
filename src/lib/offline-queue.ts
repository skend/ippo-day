// Offline check-in queue (ADR 5.6): check-ins that fail to reach the server
// are stored in localStorage WITH their localDate captured at check-in time
// (not flush time), then flushed on reconnect. The server's 3-day window
// validation and @@unique([habitId, date]) keep replays safe.

export type QueuedCheckIn = {
  habitId: string;
  dateKey: string;
  twoMinuteOnly: boolean;
};

const KEY = "ah-offline-checkins";

export function loadQueue(): QueuedCheckIn[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as QueuedCheckIn[]) : [];
  } catch {
    return [];
  }
}

function saveQueue(items: QueuedCheckIn[]) {
  window.localStorage.setItem(KEY, JSON.stringify(items));
}

export function enqueueCheckIn(item: QueuedCheckIn) {
  const q = loadQueue().filter(
    (x) => !(x.habitId === item.habitId && x.dateKey === item.dateKey)
  );
  q.push(item);
  saveQueue(q);
}

// POSTs every queued check-in; removes each on success, keeps failures.
export async function flushQueue(): Promise<number> {
  const q = loadQueue();
  if (q.length === 0) return 0;
  const remaining: QueuedCheckIn[] = [];
  let flushed = 0;
  for (const item of q) {
    try {
      const res = await fetch(`/api/habits/${item.habitId}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateKey: item.dateKey, twoMinuteOnly: item.twoMinuteOnly }),
      });
      if (res.ok) {
        flushed += 1;
        continue;
      }
      // Rejected (e.g. outside backfill window) — drop it, retrying forever
      // would be noise. The user will see the real state on refresh.
    } catch {
      remaining.push(item); // still offline — keep for later
    }
  }
  saveQueue(remaining);
  return flushed;
}
