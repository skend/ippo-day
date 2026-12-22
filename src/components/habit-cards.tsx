"use client";

import { useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { setHabitStatus, deleteHabit, setStackedAfter, applySampleHabit, type HabitSummary } from "@/app/actions/habits";
import { habitStatement, cadenceLabel } from "@/lib/habit-statement";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { ShareToggle } from "@/components/social-controls";

// Compact + collapsible: collapsed shows just the habit; expanded shows the
// framework details (identity, 2-minute version, reward) and the actions.
export function HabitCard({ habit }: { habit: HabitSummary }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function setStatus(status: "ACTIVE" | "PAUSED" | "ARCHIVED") {
    startTransition(async () => {
      await setHabitStatus(habit.id, status);
    });
  }

  return (
    <div className="rounded-xl border border-neutral-200 transition hover:border-neutral-300">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="min-w-0 flex-1 truncate text-sm italic">
          {habitStatement(habit.behavior, habit.time, habit.location)}
        </span>
        {habit.stackedAfterBehavior && (
          <Badge variant="outline" className="shrink-0 text-xs">stacked</Badge>
        )}
        {habit.status !== "ACTIVE" && (
          <Badge variant="outline" className="shrink-0 text-xs lowercase">{habit.status.toLowerCase()}</Badge>
        )}
        <ChevronDown className={cn("size-3.5 shrink-0 text-neutral-400 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="border-t border-neutral-100 px-4 py-3">
          <p className="text-sm text-neutral-500">
            I&apos;m becoming <span className="font-medium text-neutral-800">{habit.identity}</span>
            <span className="text-neutral-300"> · </span>
            {cadenceLabel(habit.daysOfWeek)}
            <span className="text-neutral-300"> · </span>
            v{habit.version}
          </p>
          <p className="mt-2 text-sm"><span className="font-medium text-neutral-500">Two-minute version:</span> {habit.twoMinuteVersion}</p>
          <p className="mt-1 text-sm"><span className="font-medium text-neutral-500">Reward:</span> {habit.reward ?? <span className="text-neutral-300">—</span>}</p>
          {habit.environmentTweak && (
            <p className="mt-1 text-sm"><span className="font-medium text-neutral-500">Environment:</span> {habit.environmentTweak}</p>
          )}

          {habit.stackedAfterBehavior && (
            <p className="mt-2 text-sm text-neutral-500">
              Stacked after <span className="font-medium text-neutral-800">{habit.stackedAfterBehavior}</span>
              <button
                onClick={() => startTransition(async () => { await setStackedAfter(habit.id, null); })}
                disabled={pending}
                className="ml-2 text-xs text-neutral-400 underline-offset-2 hover:underline"
              >
                detach
              </button>
            </p>
          )}
          <div className="mt-3">
            <ShareToggle habitId={habit.id} shared={habit.publicToFriends} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {habit.status === "ACTIVE" && (
              <>
                <Button variant="destructive" size="sm" disabled={pending} onClick={() => setStatus("PAUSED")}>
                  Pause
                </Button>
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => setStatus("ARCHIVED")}>
                  Archive
                </Button>
              </>
            )}
            {habit.status === "PAUSED" && (
              <>
                <Button variant="outline" size="sm" disabled={pending} onClick={() => setStatus("ACTIVE")}>
                  Resume
                </Button>
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => setStatus("ARCHIVED")}>
                  Archive
                </Button>
              </>
            )}
            {habit.status === "ARCHIVED" && (
              <>
                <Button variant="outline" size="sm" disabled={pending} onClick={() => setStatus("ACTIVE")}>
                  Restore
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    if (!confirm("Delete this habit and all its check-ins permanently? This cannot be undone.")) return;
                    startTransition(async () => {
                      await deleteHabit(habit.id);
                    });
                  }}
                >
                  Delete
                </Button>
              </>
            )}
            <Link href={`/habits/${habit.id}`} className="ml-auto text-xs text-neutral-400 hover:text-neutral-700 hover:underline">
              Heatmap & details →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export function SampleActions({ sampleId, customize = false }: { sampleId: string; customize?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant={customize ? "ghost" : "default"}
      disabled={pending}
      onClick={() => {
        if (customize) {
          router.push(`/habits/new?from=${sampleId}`);
        } else {
          startTransition(async () => {
            await applySampleHabit(sampleId);
          });
        }
      }}
    >
      {pending ? "Adding…" : customize ? "Customize first" : "Use this habit"}
    </Button>
  );
}
