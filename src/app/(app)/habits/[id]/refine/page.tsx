import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notFound, redirect } from "next/navigation";
import { REFINEMENT_REASONS } from "@/app/actions/habits";
import Link from "next/link";

export const instant = false;

// Placeholder for the EPIC-08 refinement wizard. The scorecard and emails
// deep-link here with ?reason=<four-laws diagnosis> prefilled.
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
  const reason = typeof sp.reason === "string" && REFINEMENT_REASONS.includes(sp.reason as never)
    ? sp.reason
    : "TOO_HARD";

  const habit = await prisma.habit.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!habit) notFound();

  return (
    <div className="py-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Refine this habit</h1>
      <p className="mx-auto mt-3 max-w-md text-sm text-neutral-500">
        The diagnosis suggested this habit may be{" "}
        <strong>{reason.toLowerCase().replace(/_/g, " ")}</strong>. The guided
        refinement wizard — diagnose which law broke, rewrite the habit, keep
        your streak — arrives with the refinement emails epic.
      </p>
      <Link href={`/habits/${habit.id}`} className="mt-6 inline-block text-sm text-neutral-400 hover:underline">
        ← Back to habit
      </Link>
    </div>
  );
}
