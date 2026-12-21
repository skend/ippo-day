"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { TodayHabit, PausedHabit } from "@/lib/today-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Check, CircleHelp, Moon, X } from "lucide-react";

// One-tap check-in; recovery affordance = the two-minute version (ADR).
export default function TodayCard({ habit }: { habit: TodayHabit }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState<{ twoMinuteOnly: boolean } | null>(
    habit.state === "completed"
      ? { twoMinuteOnly: false }
      : habit.state === "two-minute"
        ? { twoMinuteOnly: true }
        : null
  );

  function checkIn(dateKey?: string, twoMinuteOnly = false) {
    startTransition(async () => {
      const res = await fetch(`/api/habits/${habit.id}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateKey, twoMinuteOnly }),
      });
      if (res.ok) {
        if (!dateKey) setDone({ twoMinuteOnly });
        router.refresh();
      }
    });
  }

  function undo(dateKey?: string) {
    startTransition(async () => {
      const qs = dateKey ? `?dateKey=${dateKey}` : "";
      const res = await fetch(`/api/habits/${habit.id}/checkin${qs}`, { method: "DELETE" });
      if (res.ok) {
        setDone(null);
        router.refresh();
      }
    });
  }

  const isDone = done !== null;

  return (
    <Card className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* The tick toggle: red X idle → grey question mark on hover → green tick when done */}
        {habit.state === "no-cue-today" ? (
          <span className="text-xs text-neutral-300">—</span>
        ) : (
          <button
            onClick={() => (isDone ? undo() : checkIn())}
            disabled={pending}
            aria-pressed={isDone}
            title={isDone ? "Mark incomplete" : "Mark complete"}
            className={`group flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90 disabled:opacity-50 ${
              isDone
                ? "border-green-200 bg-green-100 text-green-700"
                : "border-neutral-200 bg-white text-neutral-300 hover:border-neutral-300"
            }`}
          >
            {isDone ? (
              <Check className="size-4" />
            ) : (
              <span className="relative block size-4">
                <X className="absolute inset-0 size-4 transition-opacity group-hover:opacity-0" />
                <CircleHelp className="absolute inset-0 size-4 text-neutral-400 opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
            )}
          </button>
        )}

        {/* Statement + meta */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">{habit.statement}</p>
          <p className="truncate text-xs text-neutral-500">
            I&apos;m becoming {habit.identity} · streak {habit.currentStreak.value}{" "}
            {habit.currentStreak.unit}{habit.currentStreak.value === 1 ? "" : "s"} ·{" "}
            {habit.thisWeek.completed}/{habit.thisWeek.expected} this week
            {habit.flexedThisWeek > 0 && ` · ${habit.flexedThisWeek} flexed`}
          </p>
        </div>

        <Badge variant="outline" className="shrink-0">{habit.time}</Badge>
      </div>

      {habit.nmtWarning && !isDone && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1.5">
          <p className="text-xs text-amber-800">
            <strong>Never miss twice</strong> — the 2-minute version gets you back on track.
          </p>
          <Button size="sm" className="h-6 px-2 text-xs" disabled={pending} onClick={() => checkIn(undefined, true)}>
            Do it now
          </Button>
        </div>
      )}

      {!isDone && habit.backfillCandidates.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-neutral-400">Missed recently?</span>
          {habit.backfillCandidates.map((c) => (
            <Button
              key={c.dateKey}
              size="sm"
              variant="outline"
              className="h-6 px-2 text-xs"
              disabled={pending}
              onClick={() => checkIn(c.dateKey)}
            >
              Log {c.label}
            </Button>
          ))}
        </div>
      )}
    </Card>
  );
}

export function PausedHabitRow({ habit }: { habit: PausedHabit }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-neutral-100 px-3 py-2">
      <Moon className="size-3.5 text-neutral-300" />
      <span className="text-sm text-neutral-400">{habit.behavior}</span>
      <span className="text-xs text-neutral-300">{habit.time}</span>
    </div>
  );
}
