import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import HabitWizard, { type WizardDefaults } from "@/components/habit-wizard";

// Reads searchParams (?from=<sampleId> prefill) → per-request rendering.
export const instant = false;

export default async function NewHabitPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const from = typeof params.from === "string" ? params.from : undefined;

  const session = await auth();
  if (!session?.user?.id) redirect("/signin");
  const { prisma } = await import("@/lib/prisma");

  let defaults: WizardDefaults | undefined;
  if (from) {
    // Prefill from a sample the user wants to customize first.
    const sample = await prisma.sampleHabit.findUnique({ where: { id: from } });
    if (sample) {
      defaults = {
        behavior: sample.behavior,
        time: sample.time,
        location: sample.location,
        identity: sample.identity,
        twoMinuteVersion: sample.twoMinuteVersion,
        reward: sample.reward,
      };
    }
  }

  const anchors = await prisma.habit.findMany({
    where: { userId: session.user.id, status: "ACTIVE" },
    select: { id: true, behavior: true, daysOfWeek: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Create a habit</h1>
      <p className="mb-6 text-sm text-neutral-500">
        Five steps, straight from the book. It takes about two minutes.
      </p>
      <HabitWizard defaults={defaults} anchors={anchors} />
    </div>
  );
}
