"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "cn";

export type Affirmation = { identity: string; votes: number };

// Collapsible summary of this month's identity votes, in first-person:
// "28 times I affirmed I am a runner."
export default function Affirmations({ votes }: { votes: Affirmation[] }) {
  const [open, setOpen] = useState(false);
  const total = votes.reduce((n, v) => n + v.votes, 0);

  return (
    <div className="rounded-lg border border-neutral-100 px-3 py-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-1.5 text-left"
        aria-expanded={open}
      >
        <ChevronDown className={cn("size-3.5 text-neutral-400 transition-transform", open && "rotate-180")} />
        <span className="text-sm text-neutral-600">
          Affirmations
          <span className="ml-2 text-xs text-neutral-400">
            {total} this month
          </span>
        </span>
      </button>

      {open && (
        <ul className="mt-2 space-y-1 pl-5">
          {votes.map((v) => (
            <li key={v.identity} className="text-sm text-neutral-700">
              <span className="font-medium">{v.votes}</span>{" "}
              {v.votes === 1 ? "time" : "times"} I affirmed{" "}
              <em>I am {v.identity}</em>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
