import { auth } from "@/lib/auth";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { createHash } from "crypto";
import AcceptInviteButton from "@/components/accept-invite-button";

export const instant = false;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const session = await auth();
  if (!session?.user?.id) {
    // New user path: sign in, then land back here to auto-accept.
    return (
      <main className="mx-auto max-w-md px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">You&apos;re invited</h1>
        <p className="mt-3 text-sm text-neutral-500">
          Sign in with Google to accept this invite and share your steps with a friend.
        </p>
        <AcceptInviteButton token={token} signedIn={false} />
        <p className="mt-6 text-xs text-neutral-400">
          <Link href="/about" className="hover:underline">What is ippo?</Link>
        </p>
      </main>
    );
  }

  // Validate silently for the display; redemption happens in the action.
  const link = await prisma.inviteLink.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  const valid = link && link.expiresAt > new Date() && link.usedCount < link.maxRedemptions;

  let inviterName: string | null = null;
  if (valid) {
    const inviter = await prisma.user.findUnique({
      where: { id: link.creatorId },
      select: { name: true },
    });
    inviterName = inviter?.name ?? null;
    if (inviter?.name === session.user?.name) inviterName = null; // own link
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16 text-center">
      {valid && inviterName ? (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">
            {inviterName} invited you to ippo
          </h1>
          <p className="mt-3 text-sm text-neutral-500">
            Accept to become accountability friends — you&apos;ll see each
            other&apos;s shared habits and streaks. Sharing is per-habit and
            always under each person&apos;s control.
          </p>
          <AcceptInviteButton token={token} signedIn />
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold tracking-tight">Invite expired</h1>
          <p className="mt-3 text-sm text-neutral-500">
            This link is no longer valid — ask your friend for a fresh one.
          </p>
          <Link href="/today" className="mt-4 inline-block text-sm text-neutral-400 hover:underline">
            Go to ippo
          </Link>
        </>
      )}
    </main>
  );
}
