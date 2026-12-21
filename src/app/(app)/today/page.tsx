import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const instant = false;

// Full Today view (cue-time ordering, check-ins, flex days, never-miss-twice)
// arrives in EPIC-04. Until the user has habits, this routes them to creation.
export default async function TodayPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const count = await prisma.habit.count({
    where: { userId: session.user.id, status: "ACTIVE" },
  });

  if (count === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-neutral-500">
          You do not rise to the level of your goals. You fall to the level of
          your systems — so let&apos;s build one.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link className={buttonVariants({ variant: "default" })} href="/habits/new">Create your first habit</Link>
          <Link className={buttonVariants({ variant: "outline" })} href="/samples">Start from a sample</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="py-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
      <p className="mt-3 text-sm text-neutral-500">
        {count} active habit{count === 1 ? "" : "s"}. Check-ins and the full Today
        view arrive in the tracking epic.
      </p>
      <Link className={buttonVariants({ variant: "outline" }) + " mt-4"} href="/habits">View habits</Link>
    </div>
  );
}
