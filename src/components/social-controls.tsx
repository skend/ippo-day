"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createInviteLink, unfriend, blockUser, unblock } from "@/app/actions/friends";
import { Button } from "@/components/ui/button";

// "Create invite link" — generates once per click; the token is shown exactly
// once (only its hash is stored server-side).
export function InviteLinkCreator() {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div>
      <Button
        size="sm"
        disabled={pending}
        onClick={() => {
          setError(null);
          setCopied(false);
          startTransition(async () => {
            const result = await createInviteLink();
            if (result?.error) setError(result.error);
            else setUrl(result.url ?? null);
          });
        }}
      >
        {pending ? "Creating…" : "Create invite link"}
      </Button>

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {url && (
        <div className="mt-3 rounded-lg border border-neutral-100 bg-neutral-50 p-3">
          <code className="block break-all text-xs text-neutral-600">{url}</code>
          <div className="mt-2 flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(url);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
            <span className="text-xs text-neutral-400">
              Works for 7 days, up to 5 people. Send it to one friend.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function FriendActions({ friendId }: { friendId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await unfriend(friendId);
          })
        }
      >
        Unfriend
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await blockUser(friendId);
          })
        }
      >
        Block
      </Button>
    </div>
  );
}

export function UnblockButton({ blockedId }: { blockedId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await unblock(blockedId);
        })
      }
    >
      Unblock
    </Button>
  );
}

// Per-habit share toggle (default OFF, owner-controlled).
export function ShareToggle({
  habitId,
  shared,
}: {
  habitId: string;
  shared: boolean;
}) {
  const router = useRouter();
  const [optimistic, setOptimistic] = useState(shared);
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-neutral-600">
      <input
        type="checkbox"
        checked={optimistic}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          setOptimistic(next);
          startTransition(async () => {
            const { setHabitSharing } = await import("@/app/actions/friends");
            const result = await setHabitSharing(habitId, next);
            if (result?.error) {
              setOptimistic(shared); // revert on failure
              return;
            }
            router.refresh();
          });
        }}
      />
      Share with friends
    </label>
  );
}
