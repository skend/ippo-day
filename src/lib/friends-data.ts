// Server-side assembly for the Friends page (ADR Social semantics).
// Friends see, per SHARED habit: today's status (in the FRIEND's timezone),
// current streak, this-week count. Excused renders as a neutral "rest day".
// Blocks filter friendship rows out of every query.
// Uses the shared evaluation pipeline (src/lib/evaluation.ts).

import { prisma } from "@/lib/prisma";
import { todayKey, weekdayBit, addDays } from "@/lib/dates";
import { loadEntryFlags } from "@/lib/entry-store";
import { evaluateHabitRow, resolveCadences } from "@/lib/evaluation";

export type SharedHabitStatus = {
  id: string;
  stackedUnderBehavior?: string;
  behavior: string;
  time: string;
  identity: string;
  state: "done" | "two-minute" | "not-yet" | "rest-day" | "no-cue-today";
  streak: { value: number; unit: "day" | "week" };
  thisWeek: { completed: number; expected: number };
};

export type FriendView = {
  id: string;
  name: string;
  image: string | null;
  localDayLabel: string; // e.g. "Mon, Dec 21"
  habits: SharedHabitStatus[];
};

export type FriendsPageData = {
  friends: FriendView[];
  blocked: { id: string; name: string; image: string | null }[];
  activeShareCount: number;
};

function dayLabel(key: string): string {
  const d = new Date(`${key}T00:00:00.000Z`);
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  const mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()];
  return `${wd}, ${mo} ${d.getUTCDate()}`;
}

export async function getFriendsPageData(userId: string): Promise<FriendsPageData> {
  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });
  const myToday = todayKey(me?.timezone ?? "UTC");

  // Accepted friendships, with blocks filtered out of every query (ADR).
  const [friendships, blocks] = await Promise.all([
    prisma.friendship.findMany({
      where: {
        status: "ACCEPTED",
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      select: { requesterId: true, addresseeId: true },
    }),
    prisma.block.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    }),
  ]);
  const blockedIds = new Set(
    blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId))
  );

  const friendIds = [
    ...new Set(
      friendships
        .map((f) => (f.requesterId === userId ? f.addresseeId : f.requesterId))
        .filter((id) => !blockedIds.has(id) && id !== userId)
    ),
  ];

  // Habits my friends have explicitly shared (per-habit opt-in, default OFF).
  const sharedHabits = friendIds.length
    ? await prisma.habit.findMany({
        where: { userId: { in: friendIds }, publicToFriends: true, status: { not: "ARCHIVED" } },
        select: {
          id: true, userId: true, behavior: true, time: true, identity: true,
          daysOfWeek: true, createdAt: true, pausedAt: true, pausedUntil: true,
          stackedAfterId: true,
        },
      })
    : [];

  const habitUserIds = [...new Set(sharedHabits.map((h) => h.userId))];
  const friendUsers = habitUserIds.length
    ? await prisma.user.findMany({
        where: { id: { in: habitUserIds } },
        select: { id: true, name: true, email: true, image: true, timezone: true },
      })
    : [];
  const userById = new Map(friendUsers.map((u) => [u.id, u]));

  const entriesByHabit = await loadEntryFlags(
    sharedHabits.map((h) => h.id),
    addDays(myToday, -60)
  );

  // Group shared habits by friend, compute per-habit status in THEIR timezone.
  const friendViews: FriendView[] = [];
  for (const friendId of friendIds) {
    const friend = userById.get(friendId);
    if (!friend) continue;

    const friendToday = todayKey(friend.timezone);
    const friendHabits = sharedHabits.filter((h) => h.userId === friendId);
    const cadences = resolveCadences(friendHabits);

    const habits: SharedHabitStatus[] = friendHabits.map((h) => {
      const bundle = evaluateHabitRow(
        { ...h, daysOfWeek: cadences.get(h.id) ?? h.daysOfWeek },
        entriesByHabit.get(h.id) ?? new Map(),
        friendToday,
        addDays(friendToday, -60)
      );
      // Shared habits of accepted friends always have a schedule.
      const evaluation = bundle!.evaluation;
      const streak = bundle!.streak;

      const expectedToday = (weekdayBit(friendToday) & h.daysOfWeek) !== 0;
      const todayEntry = entriesByHabit.get(h.id)?.get(friendToday);
      let state: SharedHabitStatus["state"];
      if (!expectedToday) state = "no-cue-today";
      else if (todayEntry?.completed) state = todayEntry.twoMinuteOnly ? "two-minute" : "done";
      else if (evaluation.states.get(friendToday) === "excused") state = "rest-day";
      else state = "not-yet";

      const anchorBehavior = h.stackedAfterId
        ? sharedHabits.find((a) => a.id === h.stackedAfterId)?.behavior
        : undefined;

      return {
        id: h.id,
        stackedUnderBehavior: anchorBehavior,
        behavior: h.behavior,
        time: h.time,
        identity: h.identity,
        state,
        streak,
        thisWeek: bundle!.week,
      };
    });

    // primary habits by cue time, then each stacked habit after its anchor
    const primaries = friendHabits.filter((h) => !h.stackedAfterId);
    const ordered: SharedHabitStatus[] = [];
    const byId = new Map(habits.map((h) => [h.id, h]));
    for (const primary of primaries.sort((a, b) => a.time.localeCompare(b.time))) {
      const ps = byId.get(primary.id);
      if (ps) ordered.push(ps);
      for (const child of friendHabits.filter((c) => c.stackedAfterId === primary.id)) {
        const cs = byId.get(child.id);
        if (cs) ordered.push(cs);
      }
    }
    // orphans (stacked on an unshared/paused anchor) keep cue-time order
    for (const h of habits) {
      if (!ordered.includes(h)) ordered.push(h);
    }

    friendViews.push({
      id: friendId,
      name: friend.name ?? friend.email.split("@")[0] ?? "Friend",
      image: friend.image,
      localDayLabel: dayLabel(friendToday),
      habits: ordered,
    });
  }
  friendViews.sort((a, b) => a.name.localeCompare(b.name));

  // Blocked list (I blocked them).
  const blockedList = blockedIds.size
    ? await prisma.user.findMany({
        where: { id: { in: [...blockedIds] } },
        select: { id: true, name: true, image: true },
      })
    : [];

  const activeShareCount = await prisma.habit.count({
    where: { userId, publicToFriends: true, status: "ACTIVE" },
  });

  return {
    friends: friendViews,
    blocked: blockedList.map((u) => ({
      id: u.id,
      name: u.name ?? "User",
      image: u.image,
    })),
    activeShareCount,
  };
}
