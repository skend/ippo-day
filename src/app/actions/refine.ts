"use server";

// refineHabit (ADR): same habitId, version++, Refinement row with FULL
// before/after snapshots + four-laws reason. Entry rows untouched →
// streak continues; the adherence window resets from Refinement.createdAt.

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { REFINEMENT_REASONS, type RefinementReason } from "@/lib/refinement";
import type { CreateHabitInput } from "@/app/actions/habits";
// REFINEMENT_REASONS lives in @/lib/refinement — "use server" files may only
// export async functions (learned that one the hard way in the Vercel build).

export async function refineHabit(
  habitId: string,
  reason: RefinementReason,
  note: string | undefined,
  fields: CreateHabitInput
): Promise<{ error?: string }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { error: "Unauthorized" };

  if (!REFINEMENT_REASONS.includes(reason)) return { error: "Invalid reason." };

  const habit = await prisma.habit.findUnique({ where: { id: habitId } });
  if (!habit || habit.userId !== userId) return { error: "Not found." };

  // Field validation mirrors creation: the 2-minute version is mandatory.
  for (const [field, value] of Object.entries(fields)) {
    if (typeof value === "string" && value.trim().length > 200) {
      return { error: `${field} is too long (max 200 characters).` };
    }
  }
  if (!fields.behavior?.trim()) return { error: "The behavior is required." };
  if (!fields.time?.trim()) return { error: "A cue time is required." };
  if (!fields.location?.trim()) return { error: "A location is required." };
  if (!fields.identity?.trim()) return { error: "An identity is required." };
  if (!fields.twoMinuteVersion?.trim()) return { error: "A two-minute version is required." };
  if (!fields.reward?.trim()) return { error: "A reward is required." };
  if (!Number.isInteger(fields.daysOfWeek) || fields.daysOfWeek < 1 || fields.daysOfWeek > 127) {
    return { error: "Pick at least one day of the week." };
  }

  const snapshot = {
    behavior: habit.behavior,
    time: habit.time,
    location: habit.location,
    identity: habit.identity,
    daysOfWeek: habit.daysOfWeek,
    twoMinuteVersion: habit.twoMinuteVersion,
    reward: habit.reward,
    bundleNote: habit.bundleNote,
    environmentTweak: habit.environmentTweak,
  };

  await prisma.$transaction([
    prisma.refinement.create({
      data: {
        habitId,
        versionBefore: habit.version,
        versionAfter: habit.version + 1,
        snapshotBefore: snapshot,
        snapshotAfter: { ...snapshot, ...fields, behavior: fields.behavior.trim(), time: fields.time.trim(), location: fields.location.trim(), identity: fields.identity.trim(), twoMinuteVersion: fields.twoMinuteVersion.trim(), reward: fields.reward.trim(), bundleNote: fields.bundleNote?.trim() || null, environmentTweak: fields.environmentTweak?.trim() || null },
        reason,
        note: note?.trim() || null,
      },
    }),
    prisma.habit.update({
      where: { id: habitId },
      data: {
        version: habit.version + 1,
        behavior: fields.behavior.trim(),
        time: fields.time.trim(),
        location: fields.location.trim(),
        identity: fields.identity.trim(),
        daysOfWeek: fields.daysOfWeek,
        twoMinuteVersion: fields.twoMinuteVersion.trim(),
        reward: fields.reward.trim(),
        bundleNote: fields.bundleNote?.trim() || null,
        environmentTweak: fields.environmentTweak?.trim() || null,
        // A refinement is a fresh start: reactivate if it was paused, and
        // reset the pause markers.
        status: "ACTIVE",
        pausedAt: null,
        pausedUntil: null,
      },
    }),
  ]);

  revalidatePath("/habits");
  revalidatePath("/today");
  revalidatePath(`/habits/${habitId}`);
  return {};
}
