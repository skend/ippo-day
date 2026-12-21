"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "crypto";
import { headers } from "next/headers";

// ── Social actions (ADR Social semantics) ────────────────────────────────────
// - Discovery: invite-by-link ONLY (no email search — no account enumeration).
// - Tokens: opaque 32-byte random, stored HASHED (SHA-256); multi-redemption
//   (default 5) with expiry (7 days). Generation rate-limited per user/day.
// - Revocation: immediate and silent. Blocks live in their own table.

const LINK_MAX_REDEMPTIONS = 5;
const LINK_TTL_DAYS = 7;
const LINKS_PER_DAY = 10;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

export async function createInviteLink(): Promise<{ url?: string; error?: string }> {
  const userId = await requireUserId();

  // Rate limit on GENERATION per user per day (ADR), counted in Postgres.
  const startOfUtcDay = new Date();
  startOfUtcDay.setUTCHours(0, 0, 0, 0);
  const createdToday = await prisma.inviteLink.count({
    where: { creatorId: userId, createdAt: { gte: startOfUtcDay } },
  });
  if (createdToday >= LINKS_PER_DAY) {
    return { error: "Link limit reached for today — try again tomorrow." };
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + LINK_TTL_DAYS * 86_400_000);
  await prisma.inviteLink.create({
    data: {
      creatorId: userId,
      tokenHash: hashToken(token),
      maxRedemptions: LINK_MAX_REDEMPTIONS,
      expiresAt,
    },
  });

  const host = (await headers()).get("origin") ?? "";
  const url = `${host}/invite/${token}`;
  revalidatePath("/friends");
  return { url };
}

// Redeem an invite token: shows as "accept" in the UI; idempotent if already
// friends. Refused silently-ish if a block exists in either direction.
export async function redeemInvite(token: string): Promise<{ error?: string; already?: boolean }> {
  const userId = await requireUserId();

  if (typeof token !== "string" || token.length < 20 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return { error: "Invalid invite link." };
  }
  const link = await prisma.inviteLink.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!link || link.expiresAt < new Date() || link.usedCount >= link.maxRedemptions) {
    return { error: "This invite link is no longer valid." };
  }
  if (link.creatorId === userId) return { error: "That's your own invite link." };

  // Blocks are bidirectional walls: neither side can (re)connect this way.
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: link.creatorId, blockedId: userId },
        { blockerId: userId, blockedId: link.creatorId },
      ],
    },
  });
  if (block) return { error: "This invite link is no longer valid." };

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId: link.creatorId, addresseeId: userId },
        { requesterId: userId, addresseeId: link.creatorId },
      ],
    },
  });
  if (existing) return { already: true };

  try {
    await prisma.friendship.create({
      data: { requesterId: link.creatorId, addresseeId: userId, status: "ACCEPTED" },
    });
  } catch {
    return { already: true }; // unique constraint — already connected
  }

  await prisma.inviteLink.update({
    where: { id: link.id },
    data: { usedCount: { increment: 1 } },
  });
  revalidatePath("/friends");
  return {};
}

// Unfriending removes both rows — immediate and silent (ADR).
export async function unfriend(friendId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();
  await prisma.friendship.deleteMany({
    where: {
      OR: [
        { requesterId: userId, addresseeId: friendId },
        { requesterId: friendId, addresseeId: userId },
      ],
    },
  });
  revalidatePath("/friends");
  return {};
}

// Blocking: separate table (ADR — no row mutation the blocked user can
// observe); also removes the friendship entirely.
export async function blockUser(blockedId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();
  if (userId === blockedId) return { error: "Not possible." };
  await prisma.$transaction([
    prisma.friendship.deleteMany({
      where: {
        OR: [
          { requesterId: userId, addresseeId: blockedId },
          { requesterId: blockedId, addresseeId: userId },
        ],
      },
    }),
    prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId: userId, blockedId } },
      create: { blockerId: userId, blockedId },
      update: {},
    }),
  ]);
  revalidatePath("/friends");
  return {};
}

export async function unblock(blockedId: string): Promise<{ error?: string }> {
  const userId = await requireUserId();
  await prisma.block.deleteMany({
    where: { blockerId: userId, blockedId },
  });
  revalidatePath("/friends");
  return {};
}

// Per-habit share toggle, default OFF (ADR).
export async function setHabitSharing(
  habitId: string,
  share: boolean
): Promise<{ error?: string }> {
  const userId = await requireUserId();
  const habit = await prisma.habit.findUnique({ where: { id: habitId } });
  if (!habit || habit.userId !== userId) return { error: "Not found." };
  await prisma.habit.update({
    where: { id: habitId },
    data: { publicToFriends: share },
  });
  revalidatePath("/friends");
  revalidatePath("/habits");
  return {};
}

// Sign-in redirect for the invite flow (token preserved through auth).
export async function goSignIn(token: string): Promise<void> {
  redirect(`/signin?next=${encodeURIComponent(`/invite/${token}`)}`);
}
