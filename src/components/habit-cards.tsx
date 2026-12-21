"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setHabitStatus, applySampleHabit, type HabitSummary } from "@/app/actions/habits";
import { habitStatement, cadenceLabel } from "@/lib/habit-statement";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function HabitCard({ habit }: { habit: HabitSummary }) {
  const [pending, startTransition] = useTransition();

  function setStatus(status: "ACTIVE" | "PAUSED" | "ARCHIVED") {
    startTransition(async () => {
      await setHabitStatus(habit.id, status);
    });
  }

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-sm font-medium italic">{habitStatement(habit.behavior, habit.time, habit.location)}</p>
          <Badge variant="outline" className="shrink-0">{cadenceLabel(habit.daysOfWeek)}</Badge>
        </div>
        <p className="mt-2 text-sm text-neutral-500">
          I&apos;m becoming <span className="font-medium text-neutral-800">{habit.identity}</span>
        </p>
        <p className="mt-3 text-sm"><span className="font-medium text-neutral-500">Two-minute version:</span> {habit.twoMinuteVersion}</p>
        <p className="mt-1 text-sm"><span className="font-medium text-neutral-500">Reward:</span> {habit.reward}</p>
        {habit.environmentTweak && (
          <p className="mt-1 text-sm"><span className="font-medium text-neutral-500">Environment:</span> {habit.environmentTweak}</p>
        )}

        <div className="mt-4 flex gap-2">
          {habit.status === "ACTIVE" && (
            <>
              <Button variant="outline" size="sm" disabled={pending} onClick={() => setStatus("PAUSED")}>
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
            <Button variant="outline" size="sm" disabled={pending} onClick={() => setStatus("ACTIVE")}>
              Restore
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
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
