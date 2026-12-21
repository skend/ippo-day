"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { TodayHabit, PausedHabit } from "@/lib/today-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Check, Moon } from "lucide-react";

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

  const isDone = done !== null;

  return (
    <Card className={habit.nmtWarning ? "border-amber-400" : undefined}>
      <CardContent className="pt-5 pb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{habit.statement}</p>
            <p className="mt-1 text-xs text-neutral-500">
              I&apos;m becoming {habit.identity} · streak {habit.currentStreak.value}{" "}
              {habit.currentStreak.unit}
              {habit.currentStreak.value === 1 ? "" : "s"} · this week{" "}
              {habit.thisWeek.completed}/{habit.thisWeek.expected}
              {habit.flexedThisWeek > 0 && ` · ${habit.flexedThisWeek} flexed`}
            </p>
          </div>
          <Badge variant="outline" className="shrink-0">{habit.time}</Badge>
        </div>

        {habit.nmtWarning && !isDone && (
          <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 p-3">
            <p className="text-sm text-amber-800">
              You missed your last expected day. <strong>Never miss twice</strong> —
              do the two-minute version now and you&apos;re back on track.
            </p>
            <Button size="sm" className="mt-2" disabled={pending} onClick={() => checkIn(undefined, true)}>
              Do the 2-minute version
            </Button>
          </div>
        )}

        {habit.state === "no-cue-today" ? (
          <p className="mt-3 text-xs text-neutral-400">Not scheduled today.</p>
        ) : isDone ? (
          <p className="mt-3 text-sm text-green-700">
            <Check className="mr-1 inline size-4" />
            {done!.twoMinuteOnly ? "Done (two-minute version)" : "Done"}
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={pending} onClick={() => checkIn()}>
              {pending ? "Checking in…" : "Check in"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => checkIn(undefined, true)}
            >
              Log 2-minute version
            </Button>
          </div>
        )}

        {!isDone && habit.backfillCandidates.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-neutral-400">Missed recently?</span>
            {habit.backfillCandidates.map((c) => (
              <Button
                key={c.dateKey}
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => checkIn(c.dateKey)}
              >
                Log {c.label}
              </Button>
            ))}
          </div>
        )}
      </CardContent>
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
