import { prisma } from "@/lib/prisma";
import Link from "next/link";
import SampleCard, { type SampleCardData } from "@/components/sample-card";

const AREA_LABELS: Record<string, string> = {
  health: "Health",
  money: "Money",
  learning: "Learning",
  relationships: "Relationships",
};

export const instant = false;

export default async function SamplesPage() {
  const samples = await prisma.sampleHabit.findMany({ orderBy: [{ area: "asc" }, { id: "asc" }] });

  const byArea = samples.reduce<Record<string, typeof samples>>((acc, s) => {
    (acc[s.area] ??= []).push(s);
    return acc;
  }, {});

  const toCard = (s: (typeof samples)[number]): SampleCardData => ({
    id: s.id,
    behavior: s.behavior,
    time: s.time,
    location: s.location,
    identity: s.identity,
    twoMinuteVersion: s.twoMinuteVersion,
    reward: s.reward,
    lawNotes: s.lawNotes as Record<string, string>,
  });

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Sample habits</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Each sample is fully formed. Expand one to see the whole breakdown — and
          which of the Four Laws each part serves. Use as-is, or customize first.
        </p>
      </div>

      {samples.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 p-10 text-center">
          <p className="text-sm text-neutral-600">No samples seeded yet.</p>
          <p className="mt-2 text-xs text-neutral-400">
            Run <code>npx prisma db seed</code> to load them.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(byArea).map(([area, list]) => (
            <section key={area}>
              <h2 className="mb-2 text-sm font-medium uppercase tracking-wide text-neutral-400">
                {AREA_LABELS[area] ?? area}
              </h2>
              <div className="grid gap-2">
                {list.map((sample) => (
                  <SampleCard key={sample.id} sample={toCard(sample)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <p className="mt-8 text-center text-sm text-neutral-400">
        Or build your own from scratch —{" "}
        <Link href="/habits/new" className="underline">
          open the wizard
        </Link>
        .
      </p>
    </div>
  );
}
