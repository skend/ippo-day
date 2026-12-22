"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type CreateHabitInput = {
  behavior: string;
  time: string;
  location: string;
  identity: string;
  twoMinuteVersion: string;
  reward?: string;
  bundleNote?: string;
  environmentTweak?: string;
  daysOfWeek: number;
  stackedAfterId?: string | null;
};

export type HabitSummary = {
  id: string;
  behavior: string;
  time: string;
  location: string;
  identity: string;
  twoMinuteVersion: string;
  reward: string | null;
  bundleNote: string | null;
  environmentTweak: string | null;
  daysOfWeek: number;
  version: number;
  status: "ACTIVE" | "PAUSED" | "ARCHIVED";
  publicToFriends: boolean;
  stackedAfterId: string | null;
  stackedAfterBehavior: string | null;
};

async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

function validate(input: CreateHabitInput): string | null {
  for (const [field, value] of Object.entries(input)) {
    if (typeof value === "string" && value.trim().length > 200) {
      return `${field} is too long (max 200 characters).`;
    }
  }
  if (!input.behavior?.trim()) return "The behavior is required.";
  if (!input.time?.trim()) return "A cue time is required — make it obvious.";
  if (!input.location?.trim()) return "A location is required — make it obvious.";
  if (!input.identity?.trim()) return "An identity is required — every action is a vote.";
  // The Two-Minute Rule is the floor: the app does not let a habit exist
  // without its scaled-down version (mandatory field, enforced server-side too).
  if (!input.twoMinuteVersion?.trim()) {
    return "A two-minute version is required — make it easy.";
  }
  if (!Number.isInteger(input.daysOfWeek) || input.daysOfWeek < 1 || input.daysOfWeek > 127) {
    return "Pick at least one day of the week.";
  }
  return null;
}

export async function createHabit(input: CreateHabitInput): Promise<{ error?: string }> {
  const userId = await requireUserId();
  const error = validate(input);
  if (error) return { error };

  await prisma.habit.create({
    data: {
      userId,
      version: 1,
      status: "ACTIVE",
      behavior: input.behavior.trim(),
      time: input.time.trim(),
      location: input.location.trim(),
      identity: input.identity.trim(),
      twoMinuteVersion: input.twoMinuteVersion.trim(),
      reward: input.reward?.trim() || null,
      bundleNote: input.bundleNote?.trim() || null,
      environmentTweak: input.environmentTweak?.trim() || null,
      // Stacked habits inherit the anchor's cadence (resolved at evaluation).
      daysOfWeek: input.stackedAfterId
        ? (await prisma.habit.findUnique({ where: { id: input.stackedAfterId } }))?.daysOfWeek ?? input.daysOfWeek
        : input.daysOfWeek,
      stackedAfterId: input.stackedAfterId || null,
    },
  });
  revalidatePath("/habits");
  revalidatePath("/today");
  redirect("/habits");
}

// Attach/detach a habit from its stacking anchor (null detaches). Ownership
// checked on both sides; the anchor must be an ACTIVE habit the user owns.
export async function setStackedAfter(
  habitId: string,
  anchorId: string | null
): Promise<{ error?: string }> {
  const userId = await requireUserId();
  const habit = await prisma.habit.findUnique({ where: { id: habitId } });
  if (!habit || habit.userId !== userId) return { error: "Not found." };
  if (habit.status === "ARCHIVED") return { error: "Archived habits can't be stacked." };
  if (anchorId === habitId) return { error: "A habit can't stack on itself." };

  let days = habit.daysOfWeek;
  if (anchorId) {
    const anchor = await prisma.habit.findUnique({ where: { id: anchorId } });
    if (!anchor || anchor.userId !== userId || anchor.status !== "ACTIVE") {
      return { error: "Anchor not found." };
    }
    // No cycles: walk up the chain.
    let cur = anchor;
    const seen = new Set([habit.id]);
    while (cur.stackedAfterId) {
      if (seen.has(cur.id) || cur.id === habit.id) return { error: "That would create a loop." };
      seen.add(cur.id);
      const next = await prisma.habit.findUnique({ where: { id: cur.stackedAfterId } });
      if (!next) break;
      cur = next;
    }
    days = anchor.daysOfWeek;
  }

  await prisma.habit.update({
    where: { id: habitId },
    data: { stackedAfterId: anchorId, daysOfWeek: days },
  });
  revalidatePath("/habits");
  revalidatePath("/today");
  return {};
}

// One-click "use this habit" — clones a SampleHabit into the user's habits.
export async function applySampleHabit(sampleId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();
  const sample = await prisma.sampleHabit.findUnique({ where: { id: sampleId } });
  if (!sample) return { error: "Sample not found." };

  await prisma.habit.create({
    data: {
      userId,
      version: 1,
      status: "ACTIVE",
      behavior: sample.behavior,
      time: sample.time,
      location: sample.location,
      identity: sample.identity,
      twoMinuteVersion: sample.twoMinuteVersion,
      reward: sample.reward,
    },
  });
  revalidatePath("/habits");
  revalidatePath("/today");
  redirect("/habits");
}

export async function setHabitStatus(
  habitId: string,
  status: "ACTIVE" | "PAUSED" | "ARCHIVED"
): Promise<{ error?: string }> {
  const userId = await requireUserId();
  const habit = await prisma.habit.findUnique({ where: { id: habitId } });
  if (!habit || habit.userId !== userId) return { error: "Not found." };

  await prisma.habit.update({
    where: { id: habitId },
    data: { status },
  });
  revalidatePath("/habits");
  revalidatePath("/today");
  return {};
}

// Hard delete — available for ARCHIVED habits only. Cascade removes entries
// and refinement history (schema onDelete: Cascade).
export async function deleteHabit(habitId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();
  const habit = await prisma.habit.findUnique({ where: { id: habitId } });
  if (!habit || habit.userId !== userId) return { error: "Not found." };
  if (habit.status !== "ARCHIVED") {
    return { error: "Archive the habit before deleting it." };
  }

  await prisma.habit.delete({ where: { id: habitId } });
  revalidatePath("/habits");
  revalidatePath("/today");
  return {};
}
