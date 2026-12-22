import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getTodayData } from "@/lib/today-data";
import { getProgressData } from "@/lib/progress-data";
import ProgressBlocks from "@/components/progress-blocks";
import OfflineFlush from "@/components/offline-flush";
import TodayCard, { PausedHabitRow } from "@/components/today-card";
import Affirmations from "@/components/affirmations";

export const instant = false;

export default async function TodayPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/signin");

  const data = await getTodayData(user.id, user.timezone);
  const progress = await getProgressData(user.id, user.timezone, 52);

  const scheduled = data.habits.filter((h) => h.state !== "no-cue-today");
  const notToday = data.habits.filter((h) => h.state === "no-cue-today");

  return (
    <div>
      <OfflineFlush />
      {/* Lead metrics (ADR): weekly X/Y; affirmations are collapsible below */}
      <div className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {data.weekExpected > 0 ? (
            <>
              This week{" "}
              <span className="font-medium text-neutral-800">
                {data.weekCompleted}/{data.weekExpected}
              </span>
            </>
          ) : data.paused.length > 0 ? (
            <>This week — all habits paused</>
          ) : (
            <>This week — no active habits yet</>
          )}
        </p>
      </div>

      {/* The vote ledger: the one saturated element on this page (ADR visual stimulus) */}
      <div className="mb-4 rounded-2xl border border-neutral-100 bg-white p-4">
        <ProgressBlocks days={progress.days} />
      </div>

      {data.identityVotes.length > 0 && (
        <div className="mb-8">
          <Affirmations votes={data.identityVotes} />
        </div>
      )}

      {data.habits.length === 0 ? (
        <div className="py-16 text-center">
          <p className="mx-auto max-w-md text-sm text-neutral-500">
            You do not rise to the level of your goals. You fall to the level of
            your systems — so let&apos;s build one.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link className={buttonVariants()} href="/habits/new">
              Create your first habit
            </Link>
            <Link className={buttonVariants({ variant: "outline" })} href="/samples">
              Start from a sample
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <section className="space-y-2">
            {scheduled
              .filter((h) => !h.stackedUnderId)
              .map((h) => (
                <div key={h.id} className="space-y-2">
                  <TodayCard habit={h} />
                  {/* stacked habits render right after their anchor */}
                  {scheduled
                    .filter((c) => c.stackedUnderId === h.id)
                    .map((c) => (
                      <div key={c.id} className="ml-6">
                        <TodayCard habit={c} />
                      </div>
                    ))}
                </div>
              ))}
          </section>
          {/* orphans: stacked habits whose anchor is paused/invisible */}
          {scheduled
            .filter((c) => c.stackedUnderId && !scheduled.some((h) => h.id === c.stackedUnderId))
            .map((c) => (
              <div key={c.id} className="space-y-2">
                <TodayCard habit={c} />
              </div>
            ))}

          {notToday.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-400">
                Not scheduled today
              </h2>
              <div className="space-y-2">
                {notToday.map((h) => (
                  <TodayCard key={h.id} habit={h} />
                ))}
              </div>
            </section>
          )}

          {data.paused.length > 0 && (
            <section>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-400">
                Paused
              </h2>
              <div className="space-y-2">
                {data.paused.map((h) => (
                  <PausedHabitRow key={h.id} habit={h} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
