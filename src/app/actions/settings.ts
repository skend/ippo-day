"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signOut } from "@/lib/auth";
import { revalidatePath } from "next/cache";

async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function updateTimezone(tz: string): Promise<{ error?: string }> {
  const userId = await requireUserId();
  if (typeof tz !== "string" || tz.length > 64 || !isValidTimeZone(tz)) {
    return { error: "Unknown timezone." };
  }
  await prisma.user.update({ where: { id: userId }, data: { timezone: tz } });
  revalidatePath("/settings");
  revalidatePath("/today");
  return {};
}

export type EmailPrefs = {
  digestEnabled: boolean;
  sendHour: number;
  unsubscribed: boolean;
};

export async function updateEmailPrefs(prefs: EmailPrefs): Promise<{ error?: string }> {
  const userId = await requireUserId();
  if (!Number.isInteger(prefs.sendHour) || prefs.sendHour < 0 || prefs.sendHour > 23) {
    return { error: "Send hour must be 0–23." };
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      digestEnabled: Boolean(prefs.digestEnabled),
      sendHour: prefs.sendHour,
      unsubscribed: Boolean(prefs.unsubscribed),
    },
  });
  revalidatePath("/settings");
  return {};
}

// Danger zone: deletes the account and ALL its data (schema cascades:
// habits → entries/refinements, friendships, blocks, invite links, send
// ledger, auth accounts/sessions). Manual deletion matches the ADR at v1 scale.
export async function deleteAccount(): Promise<void> {
  const userId = await requireUserId();
  await prisma.user.delete({ where: { id: userId } });
  await signOut({ redirectTo: "/" });
}
