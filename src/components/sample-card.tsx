"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { habitStatement } from "@/lib/habit-statement";
import { SampleActions } from "@/components/habit-cards";
import { cn } from "cn";

export type SampleCardData = {
  id: string;
  behavior: string;
  time: string;
  location: string;
  identity: string;
  twoMinuteVersion: string;
  reward: string;
  lawNotes: Record<string, string>;
};

// Small collapsed card; expands to reveal the full breakdown (identity,
// "why this works", two-minute version, reward) plus the action buttons.
export default function SampleCard({ sample }: { sample: SampleCardData }) {
  const [expanded, setExpanded] = useState(false);
  const notes = sample.lawNotes;

  return (
    <div className="rounded-xl border border-neutral-200 transition hover:border-neutral-300">
      {/* Collapsed: one line — statement + expand chevron */}
      <button
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={expanded}
      >
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium italic">
            {habitStatement(sample.behavior, sample.time, sample.location)}
          </span>
          <span className="text-xs text-neutral-400">
            I&apos;m becoming {sample.identity}
          </span>
        </span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-neutral-400 transition-transform", expanded && "rotate-180")}
        />
      </button>

      {expanded && (
        <div className="border-t border-neutral-100 px-4 py-4">
          <p className="text-sm text-neutral-700">
            I&apos;m becoming <span className="font-medium">{sample.identity}</span>
          </p>

          <div className="mt-3 space-y-2.5 rounded-lg bg-neutral-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">Why this works</p>
            <p className="text-sm text-neutral-600">{notes.statement}</p>
            <p className="text-sm text-neutral-600">{notes.identity}</p>
            <p className="text-sm text-neutral-600">{notes.twoMinuteVersion}</p>
            <p className="text-sm text-neutral-600">{notes.reward}</p>
          </div>

          <p className="mt-3 text-sm">
            <span className="font-medium text-neutral-500">Two-minute version:</span>{" "}
            {sample.twoMinuteVersion}
          </p>
          <p className="mt-1 text-sm">
            <span className="font-medium text-neutral-500">Reward:</span> {sample.reward}
          </p>

          <div className="mt-4 flex gap-2">
            <SampleActions sampleId={sample.id} />
            <SampleActions sampleId={sample.id} customize />
          </div>
        </div>
      )}
    </div>
  );
}
