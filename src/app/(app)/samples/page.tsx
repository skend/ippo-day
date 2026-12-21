import { prisma } from "@/lib/prisma";
import { habitStatement } from "@/lib/habit-statement";
import { Card, CardContent } from "@/components/ui/card";
import { SampleActions } from "@/components/habit-cards";
import Link from "next/link";

type LawNotes = Record<string, string>;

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

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Sample habits</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Each sample is fully formed — and annotated with which of the Four Laws each
          part serves, so browsing them teaches the method. Use one as-is, or customize it first.
        </p>
      </div>

      {samples.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 p-10 text-center">
          <p className="text-sm text-neutral-600">No samples seeded yet.</p>
          <p className="mt-2 text-xs text-neutral-400">Run <code>npx prisma db seed</code> to load them.</p>
        </div>
      ) : (
        <div className="space-y-10">
          {Object.entries(byArea).map(([area, list]) => (
            <section key={area}>
              <h2 className="mb-3 text-sm font-medium text-neutral-400 uppercase tracking-wide">
                {AREA_LABELS[area] ?? area}
              </h2>
              <div className="grid gap-4">
                {list.map((sample) => {
                  const notes = sample.lawNotes as LawNotes;
                  return (
                    <Card key={sample.id}>
                      <CardContent className="pt-6">
                        <p className="text-sm font-medium italic">
                          {habitStatement(sample.behavior, sample.time, sample.location)}
                        </p>
                        <p className="mt-2 text-sm text-neutral-500">
                          I&apos;m becoming <span className="font-medium text-neutral-800">{sample.identity}</span>
                        </p>

                        <div className="mt-4 space-y-2.5 rounded-lg bg-neutral-50 p-4">
                          <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">Why this works</p>
                          <p className="text-sm text-neutral-600">{notes.statement}</p>
                          <p className="text-sm text-neutral-600">{notes.identity}</p>
                          <p className="text-sm text-neutral-600">{notes.twoMinuteVersion}</p>
                          <p className="text-sm text-neutral-600">{notes.reward}</p>
                        </div>

                        <p className="mt-4 text-sm"><span className="font-medium text-neutral-500">Two-minute version:</span> {sample.twoMinuteVersion}</p>
                        <p className="mt-1 text-sm"><span className="font-medium text-neutral-500">Reward:</span> {sample.reward}</p>

                        <div className="mt-4 flex gap-2">
                          <SampleActions sampleId={sample.id} />
                          <SampleActions sampleId={sample.id} customize />
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <p className="mt-8 text-center text-sm text-neutral-400">
        Or build your own from scratch — <Link href="/habits/new" className="underline">open the wizard</Link>.
      </p>
    </div>
  );
}
