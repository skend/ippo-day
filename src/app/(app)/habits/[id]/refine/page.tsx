import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import RefineWizard, { type RefineDefaults } from "@/components/refine-wizard";
import { REFINEMENT_REASONS } from "@/lib/refinement";

export const instant = false;

export default async function RefinePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");
  const { id } = await params;
  const sp = await searchParams;

  const habit = await prisma.habit.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!habit) notFound();

  const reason = typeof sp.reason === "string" && REFINEMENT_REASONS.includes(sp.reason as never)
    ? sp.reason
    : "TOO_HARD";

  const defaults: RefineDefaults = {
    version: habit.version,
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

  return (
    <div>
      <Link href={`/habits/${habit.id}`} className="text-xs text-neutral-400 hover:underline">
        ← Back to habit
      </Link>
      <h1 className="mb-1 mt-3 text-2xl font-semibold tracking-tight">Refine</h1>
      <p className="mb-6 text-sm text-neutral-500">
        Same habit, new version — your streak continues.
      </p>
      <RefineWizard habitId={habit.id} defaults={defaults} prefilledReason={reason} />
    </div>
  );
}
