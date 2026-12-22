"use client";

import { useState, useTransition } from "react";
import { refineHabit } from "@/app/actions/refine";
import { REFINEMENT_REASONS } from "@/lib/refinement";
import { habitStatement, DAYS } from "@/lib/habit-statement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "cn";

const REASON_LABELS: Record<string, { label: string; hint: string }> = {
  TOO_HARD: { label: "It's too hard", hint: "The most common one — the fix is to shrink the habit, not to try harder." },
  NOT_OBVIOUS: { label: "I keep forgetting it", hint: "The cue isn't obvious — sharpen the time or place." },
  NOT_ATTRACTIVE: { label: "I dread doing it", hint: "Bundle it with something you enjoy, or pick a more inviting behavior." },
  NOT_SATISFYING: { label: "It doesn't feel worth it", hint: "Add an immediate reward — what's rewarded is repeated." },
  SCHEDULE_CHANGED: { label: "My schedule changed", hint: "Move the cue to a time that still exists in your day." },
  OTHER: { label: "Something else", hint: "Tell us below." },
};

export type RefineDefaults = {
  version: number;
  behavior: string;
  time: string;
  location: string;
  identity: string;
  daysOfWeek: number;
  twoMinuteVersion: string;
  reward: string | null;
  bundleNote: string | null;
  environmentTweak: string | null;
};

const STEPS = ["Diagnose", "Rewrite", "Review"] as const;

export default function RefineWizard({
  habitId,
  defaults,
  prefilledReason,
}: {
  habitId: string;
  defaults: RefineDefaults;
  prefilledReason: string;
}) {
  const [step, setStep] = useState(0);
  const [reason, setReason] = useState(
    REFINEMENT_REASONS.includes(prefilledReason as never) ? prefilledReason : "TOO_HARD"
  );
  const [note, setNote] = useState("");
  const [behavior, setBehavior] = useState(defaults.behavior);
  const [time, setTime] = useState(defaults.time);
  const [location, setLocation] = useState(defaults.location);
  const [daysOfWeek, setDaysOfWeek] = useState(defaults.daysOfWeek);
  const [twoMinuteVersion, setTwoMinuteVersion] = useState(defaults.twoMinuteVersion);
  const [reward, setReward] = useState(defaults.reward ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const statement = habitStatement(behavior.trim() || "___", time.trim() || "TIME", location.trim() || "LOCATION");
  const reasonInfo = REASON_LABELS[reason];

  function toggleDay(bit: number) {
    setDaysOfWeek((d) => d ^ bit);
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await refineHabit(habitId, reason as never, note, {
        behavior, time, location,
        identity: defaults.identity,
        twoMinuteVersion, reward,
        bundleNote: defaults.bundleNote ?? undefined,
        environmentTweak: defaults.environmentTweak ?? undefined,
        daysOfWeek,
      });
      if (result?.error) setError(result.error);
    });
  }

  const canAdvance =
    step === 0 ? reason in REASON_LABELS
    : step === 1
      ? behavior.trim() && time.trim() && location.trim() && twoMinuteVersion.trim() && reward.trim() && daysOfWeek > 0
      : true;

  return (
    <div className="max-w-xl">
      <div className="mb-6 flex items-center gap-1.5">
        {STEPS.map((s, i) => (
          <div key={s} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-neutral-900" : "bg-neutral-200"}`} />
        ))}
      </div>
      <p className="mb-4 text-xs uppercase tracking-wide text-neutral-400">
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </p>

      {step === 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Which law broke?</h2>
          <p className="text-sm text-neutral-500">
            Habits fail for knowable reasons. Diagnose honestly — the rewrite follows from the answer.
          </p>
          <div className="space-y-2">
            {REFINEMENT_REASONS.map((r) => (
              <label
                key={r}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition",
                  reason === r ? "border-neutral-900 bg-neutral-50" : "border-neutral-200 hover:border-neutral-300"
                )}
              >
                <input
                  type="radio"
                  name="reason"
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-medium">{REASON_LABELS[r].label}</span>
                  <span className="block text-xs text-neutral-500">{REASON_LABELS[r].hint}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="refine-note">Note <span className="text-neutral-400">(optional)</span></Label>
            <Input
              id="refine-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What happened?"
            />
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Rewrite it</h2>
          <p className="text-sm text-neutral-500">
            Same habit, new version. Your streak and history carry over — this is
            an experiment redesign, not a reset.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="rf-behavior">Behavior (full version)</Label>
            <Input id="rf-behavior" value={behavior} onChange={(e) => setBehavior(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="rf-time">When (24-hour)</Label>
              <Input id="rf-time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rf-location">Where</Label>
              <Input id="rf-location" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Which days?</Label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d) => {
                const selected = (daysOfWeek & d.bit) !== 0;
                return (
                  <label
                    key={d.bit}
                    className={`flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1.5 text-sm transition ${
                      selected
                        ? "border-neutral-900 bg-neutral-900 text-white"
                        : "border-neutral-200 bg-white text-neutral-500 hover:border-neutral-400"
                    }`}
                  >
                    <Checkbox
                      checked={selected}
                      onCheckedChange={() => toggleDay(d.bit)}
                      className="sr-only"
                    />
                    {selected ? "✓" : ""} {d.label}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rf-two">Two-minute version (mandatory)</Label>
            <Textarea id="rf-two" rows={2} value={twoMinuteVersion} onChange={(e) => setTwoMinuteVersion(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rf-reward">Reward</Label>
            <Input id="rf-reward" value={reward} onChange={(e) => setReward(e.target.value)} />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Review</h2>
          <p className="rounded-lg bg-neutral-50 p-3 text-sm italic">{statement}</p>
          <div className="space-y-2 text-sm">
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 font-medium text-neutral-500">Diagnosis</dt>
              <dd>{reasonInfo?.label ?? reason}{note && ` — ${note}`}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 font-medium text-neutral-500">Two-minute</dt>
              <dd>{twoMinuteVersion}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 font-medium text-neutral-500">Cadence</dt>
              <dd>{DAYS.filter((d) => daysOfWeek & d.bit).map((d) => d.label).join(", ")}</dd>
            </div>
          </div>
          <p className="text-xs text-neutral-400">
            This becomes v{defaults.version + 1}. The old version is kept as a
            snapshot — your streak continues.
          </p>
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 flex justify-between">
        <Button variant="ghost" disabled={step === 0 || pending} onClick={() => setStep((s) => s - 1)}>
          Back
        </Button>
        {step < STEPS.length - 1 ? (
          <Button disabled={!canAdvance} onClick={() => setStep((s) => s + 1)}>Next</Button>
        ) : (
          <Button disabled={pending} onClick={submit}>{pending ? "Saving…" : "Save refinement"}</Button>
        )}
      </div>
    </div>
  );
}
