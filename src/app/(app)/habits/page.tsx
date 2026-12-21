import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { HabitCard } from "@/components/habit-cards";
import type { HabitSummary } from "@/app/actions/habits";

export const instant = false;

export default async function HabitsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const habits = await prisma.habit.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });

  const toSummary = (h: (typeof habits)[number]): HabitSummary => ({
    id: h.id,
    behavior: h.behavior,
    time: h.time,
    location: h.location,
    identity: h.identity,
    twoMinuteVersion: h.twoMinuteVersion,
    reward: h.reward,
    bundleNote: h.bundleNote,
    environmentTweak: h.environmentTweak,
    daysOfWeek: h.daysOfWeek,
    version: h.version,
    status: h.status,
  });

  const active = habits.filter((h) => h.status === "ACTIVE").map(toSummary);
  const paused = habits.filter((h) => h.status === "PAUSED").map(toSummary);
  const archived = habits.filter((h) => h.status === "ARCHIVED").map(toSummary);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Habits</h1>
        <Link className={buttonVariants({ variant: "default" })} href="/habits/new">New habit</Link>
      </div>

      {habits.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 p-10 text-center">
          <p className="text-sm text-neutral-600">
            No habits yet. Create one with the wizard, or start from a well-formed sample.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link className={buttonVariants({ variant: "default" })} href="/habits/new">Create a habit</Link>
            <Link className={buttonVariants({ variant: "outline" })} href="/samples">Browse samples</Link>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 text-sm font-medium text-neutral-400 uppercase tracking-wide">Active ({active.length})</h2>
            {active.length > 0 ? (
              <div className="grid gap-4">{active.map((h) => <HabitCard key={h.id} habit={h} />)}</div>
            ) : (
              <p className="text-sm text-neutral-400">None — archive and pause live further down.</p>
            )}
          </section>
          {paused.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-medium text-neutral-400 uppercase tracking-wide">Paused ({paused.length})</h2>
              <div className="grid gap-4">{paused.map((h) => <HabitCard key={h.id} habit={h} />)}</div>
            </section>
          )}
          {archived.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-medium text-neutral-400 uppercase tracking-wide">Archived ({archived.length})</h2>
              <div className="grid gap-4">{archived.map((h) => <HabitCard key={h.id} habit={h} />)}</div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
