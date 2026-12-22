import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getFriendsPageData } from "@/lib/friends-data";
import { InviteLinkCreator, FriendActions, UnblockButton } from "@/components/social-controls";
import Link from "next/link";

export const instant = false;

const STATE_LABEL: Record<string, string> = {
  "done": "done",
  "two-minute": "done (2-min)",
  "not-yet": "not yet today",
  "rest-day": "rest day",
  "no-cue-today": "no cue today",
};

export default async function FriendsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const data = await getFriendsPageData(session.user.id);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Friends</h1>
          <p className="mt-1 text-sm text-neutral-500">
            {data.friends.length === 0
              ? "Accountability, by invite only."
              : `${data.friends.length} friend${data.friends.length === 1 ? "" : "s"} · you're sharing ${data.activeShareCount} habit${data.activeShareCount === 1 ? "" : "s"}`}
          </p>
        </div>
        <InviteLinkCreator />
      </div>

      {data.friends.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 p-10 text-center">
          <p className="mx-auto max-w-md text-sm text-neutral-600">
            Create an invite link and send it to one friend. You&apos;ll see each
            other&apos;s shared habits and streaks — sharing is per-habit and
            always under your control.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {data.friends.map((friend) => (
            <div key={friend.id} className="rounded-xl border border-neutral-200 px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {friend.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={friend.image} alt="" className="size-8 rounded-full" />
                ) : (
                  <div className="flex size-8 items-center justify-center rounded-full bg-neutral-100 text-xs font-medium text-neutral-500">
                    {friend.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{friend.name}</p>
                  <p className="text-xs text-neutral-400">
                    their {friend.localDayLabel}
                  </p>
                </div>
                <FriendActions friendId={friend.id} />
              </div>

              {friend.habits.length === 0 ? (
                <p className="mt-3 text-xs text-neutral-400">
                  No shared habits yet — they choose what to share.
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {friend.habits.map((h) => (
                    <li key={h.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                      <span
                        className={
                          h.state === "done" || h.state === "two-minute"
                            ? "text-green-700"
                            : h.state === "no-cue-today"
                              ? "text-neutral-300"
                              : "text-neutral-500"
                        }
                      >
                        {STATE_LABEL[h.state]}
                      </span>
                      <span className="text-neutral-300">·</span>
                      <span className="truncate">
                        {h.stackedUnderBehavior && (
                          <span className="text-neutral-400">after &ldquo;{h.stackedUnderBehavior}&rdquo; — </span>
                        )}
                        I will {h.behavior} at {h.time}
                      </span>
                      <span className="ml-auto text-xs text-neutral-400">
                        streak {h.streak.value} {h.streak.unit}
                        {h.streak.value === 1 ? "" : "s"} · {h.thisWeek.completed}/{h.thisWeek.expected} this week
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      {data.blocked.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-400">
            Blocked
          </h2>
          <ul className="space-y-2">
            {data.blocked.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-lg border border-neutral-100 px-3 py-2">
                <span className="text-sm text-neutral-400">{b.name}</span>
                <span className="ml-auto">
                  <UnblockButton blockedId={b.id} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-10 text-xs text-neutral-400">
        Friends see only what you share. To share a habit, open it under{" "}
        <Link href="/habits" className="underline">Habits</Link> and tick
        &ldquo;Share with friends.&rdquo;
      </p>
    </div>
  );
}
