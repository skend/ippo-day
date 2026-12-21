"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { enqueueCheckIn } from "@/lib/offline-queue";
import type { TodayHabit, PausedHabit } from "@/lib/today-data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Moon, X } from "lucide-react";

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

  function browserTodayKey(): string {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
  }

  function checkIn(dateKey?: string, twoMinuteOnly = false) {
    // Capture the localDate NOW (ADR: at check-in time, not flush time).
    const key = dateKey ?? browserTodayKey();
    startTransition(async () => {
      try {
        const res = await fetch(`/api/habits/${habit.id}/checkin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dateKey: key, twoMinuteOnly }),
        });
        if (!res.ok) throw new Error("rejected");
        if (!dateKey) setDone({ twoMinuteOnly });
        router.refresh();
      } catch {
        // Offline (or network hiccup) — queue and reflect intent locally.
        enqueueCheckIn({ habitId: habit.id, dateKey: key, twoMinuteOnly });
        if (!dateKey) setDone({ twoMinuteOnly });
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
    <div className="overflow-hidden rounded-xl border border-neutral-200 transition hover:border-neutral-300">
      {/* The whole row is the tap target: hover or click anywhere to toggle */}
      <button
        onClick={() => (isDone ? undo() : checkIn())}
        disabled={pending}
        aria-pressed={isDone}
        title={isDone ? "Mark incomplete" : "Mark complete"}
        className="group flex w-full items-center gap-x-3 px-4 py-3 text-left transition-colors hover:bg-neutral-50 disabled:opacity-50"
      >
        {/* The tick toggle: red X idle → grey ? on hover (scale+fade) → green tick */}
        {habit.state === "no-cue-today" ? (
          <span className="text-xs text-neutral-300">—</span>
        ) : (
          <span
            className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
              isDone
                ? "border-green-200 bg-green-100 text-green-700"
                : "border-neutral-200 bg-white text-neutral-300"
            }`}
          >
            {isDone ? (
              <Check className="size-4 animate-in fade-in zoom-in-50 duration-200" />
            ) : (
              <span className="relative flex size-4 items-center justify-center">
                <X className="absolute size-4 transition-all duration-200 group-hover:scale-50 group-hover:opacity-0" />
                <span className="absolute text-[15px] font-semibold leading-none text-neutral-400 opacity-0 scale-150 transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
                  ?
                </span>
              </span>
            )}
          </span>
        )}

        {/* Statement + meta */}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{habit.statement}</span>
          <span className="block truncate text-xs text-neutral-500">
            I&apos;m becoming {habit.identity} · streak {habit.currentStreak.value}{" "}
            {habit.currentStreak.unit}{habit.currentStreak.value === 1 ? "" : "s"} ·{" "}
            {habit.thisWeek.completed}/{habit.thisWeek.expected} this week
            {habit.flexedThisWeek > 0 && ` · ${habit.flexedThisWeek} flexed`}
          </span>
        </span>

        <Badge variant="outline" className="shrink-0">{habit.time}</Badge>
      </button>

      {habit.nmtWarning && !isDone && (
        <div className="mx-4 mb-3 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1.5">
          <p className="text-xs text-amber-800">
            <strong>Never miss twice</strong> — the 2-minute version gets you back on track.
          </p>
          <Button size="sm" className="h-6 px-2 text-xs" disabled={pending} onClick={() => checkIn(undefined, true)}>
            Do it now
          </Button>
        </div>
      )}

      {!isDone && habit.backfillCandidates.length > 0 && (
        <div className="mx-4 mb-3 flex flex-wrap items-center gap-1.5">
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
    </div>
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
