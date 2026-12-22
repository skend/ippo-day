"use client";

import { useState, useTransition } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "cn";
import { createHabit } from "@/app/actions/habits";
import { habitStatement, DAYS } from "@/lib/habit-statement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const IDENTITY_SUGGESTIONS = [
  "a runner", "a reader", "a writer", "a calm person", "an early riser",
  "a musician", "a good friend", "a present parent", "a lifelong learner",
  "an athletic person", "a fit person", "a clean person",
];

const PREPOSITIONS = ["in", "on", "at", "around", "near", "by"] as const;
type LocationPrep = (typeof PREPOSITIONS)[number] | "none";

const BEHAVIOR_EXAMPLES = [
  "run for 30 minutes",
  "meditate for ten minutes",
  "read ten pages",
  "do ten push-ups",
  "write three sentences in my journal",
  "practice the guitar for five minutes",
  "message one friend",
  "review my budget",
].map((e) => ({ display: e, value: e }));

// Two-Minute Rule examples: the full habit shrunk to a "gateway" starter.
// Displayed as "Instead of X, you could just Y"; picking fills the field
// with the starter sentence.
const TWO_MINUTE_EXAMPLES = [
  { full: "running for 30 minutes", starter: "Put on your running shoes." },
  { full: "meditating for ten minutes", starter: "Sit down and take three slow breaths." },
  { full: "reading ten pages", starter: "Read one page." },
  { full: "writing three sentences", starter: "Write one honest line." },
  { full: "practicing the guitar for five minutes", starter: "Play one chord, slowly." },
  { full: "a full gym session", starter: "Drive to the gym and walk in the door." },
  { full: "cleaning the kitchen", starter: "Wash just one dish." },
  { full: "a tidy bedroom", starter: "Make your bed." },
].map(({ full, starter }) => ({
  display: `Instead of ${full}, you could just ${starter.charAt(0).toLowerCase()}${starter.slice(1)}`,
  value: starter,
}));

// Collapsible chip list; clicking a chip fills a field. Used for behavior
// examples (step 2) and two-minute-version examples (step 4).
function ChipDisclosure({
  trigger,
  items,
  onPick,
}: {
  trigger: string;
  items: { display: string; value: string }[];
  onPick: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 text-sm text-neutral-500 transition hover:text-neutral-900"
        aria-expanded={open}
      >
        {trigger}
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 flex flex-wrap gap-2">
          {items.map((item) => (
            <Badge
              key={item.value}
              variant="outline"
              className="cursor-pointer hover:bg-neutral-100"
              onClick={() => onPick(item.value)}
            >
              {item.display}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

const PREP_REGEX = /^(in|on|at|around|near|by)\b/i;

// Split a stored location ("on the bedroom floor") into preposition + rest.
function splitLocation(value: string): { prep: LocationPrep; noun: string } {
  const m = value.trim().match(PREP_REGEX);
  if (m) return { prep: m[1].toLowerCase() as LocationPrep, noun: value.trim().slice(m[1].length).trim() };
  return { prep: "in", noun: value.trim() };
}

// Compose the stored location string from preposition + noun.
function composeLocation(prep: LocationPrep, noun: string): string {
  if (prep === "none") return noun;
  return `${prep} ${noun}`;
}

export type AnchorOption = { id: string; behavior: string; daysOfWeek: number };

export type WizardDefaults = Partial<{
  behavior: string;
  time: string;
  location: string;
  identity: string;
  twoMinuteVersion: string;
  reward: string;
}>;

const STEPS = ["Identity", "Behavior", "Cue", "Make it easy", "Make it satisfying", "Review"] as const;

export default function HabitWizard({
  defaults,
  anchors = [],
}: {
  defaults?: WizardDefaults;
  anchors?: AnchorOption[];
}) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [identity, setIdentity] = useState(defaults?.identity ?? "");
  const [behavior, setBehavior] = useState(defaults?.behavior ?? "");
  const [time, setTime] = useState(defaults?.time ?? "12:00");
  const { prep: initPrep, noun: initNoun } = splitLocation(defaults?.location ?? "");
  const [locationPrep, setLocationPrep] = useState<LocationPrep>(initPrep);
  const [locationNoun, setLocationNoun] = useState(initNoun);
  const [daysOfWeek, setDaysOfWeek] = useState(127);
  const [stackedAfterId, setStackedAfterId] = useState<string | null>(null);
  const [twoMinuteVersion, setTwoMinuteVersion] = useState(defaults?.twoMinuteVersion ?? "");
  const [reward, setReward] = useState(defaults?.reward ?? "");
  const [bundleNote, setBundleNote] = useState("");
  const [environmentTweak, setEnvironmentTweak] = useState("");

  // The stored location includes its preposition; the statement assembler
  // then keeps it verbatim.
  const location = composeLocation(locationPrep, locationNoun);

  const canAdvance = (() => {
    switch (step) {
      case 0: return identity.trim().length > 0;
      case 1: return behavior.trim().length > 0;
      case 2:
        return (
          time.trim().length > 0 &&
          location.trim().length > 0 &&
          (stackedAfterId ? true : daysOfWeek > 0)
        );
      case 3: return twoMinuteVersion.trim().length > 0; // mandatory: no skipping
      case 4: return true; // Make it satisfying is optional
      default: return true;
    }
  })();

  function toggleDay(bit: number) {
    setDaysOfWeek((d) => d ^ bit);
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await createHabit({
        behavior, time, location, identity,
        twoMinuteVersion, reward, bundleNote, environmentTweak,
        daysOfWeek, stackedAfterId,
      });
      if (result?.error) setError(result.error);
    });
  }

  const statement = habitStatement(behavior.trim() || "___", time.trim() || "TIME", location.trim() || "LOCATION");

  return (
    <Card className="max-w-xl">
      <CardContent className="pt-6">
        {/* Progress */}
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
            <h2 className="text-lg font-semibold">I&apos;m becoming…</h2>
            <p className="text-sm text-neutral-500">
              Habit change is identity change. Pick the type of person this habit belongs to.
            </p>
            <Input
              autoFocus
              value={identity}
              onChange={(e) => setIdentity(e.target.value)}
              placeholder="a runner"
            />
            <div className="flex flex-wrap gap-2">
              {IDENTITY_SUGGESTIONS.map((s) => (
                <Badge
                  key={s}
                  variant="outline"
                  className="cursor-pointer hover:bg-neutral-100"
                  onClick={() => setIdentity(s)}
                >
                  {s}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">What will you do?</h2>
            <p className="text-sm text-neutral-500">
              The full version you&apos;re aiming for — e.g. <em>&ldquo;run for 30 minutes&rdquo;</em>.
              A two-minute starter version and your weekly schedule both come later.
            </p>
            <ChipDisclosure trigger="Need an example?" items={BEHAVIOR_EXAMPLES} onPick={setBehavior} />

            <Input
              autoFocus
              value={behavior}
              onChange={(e) => setBehavior(e.target.value)}
              placeholder="run for 30 minutes"
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">When and where?</h2>
            <p className="text-sm text-neutral-500">
              Time and place make the cue obvious — the habit statement assembles itself:
            </p>
            <p className="rounded-lg bg-neutral-50 p-3 text-sm italic">{statement}</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="habit-time">When (24-hour)</Label>
                <Input
                  id="habit-time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="13:45"
                  inputMode="numeric"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="habit-location">Where</Label>
                <Input
                  id="habit-location"
                  value={locationNoun}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setLocationNoun(raw);
                    // If they typed a preposition themselves, trust it.
                    if (PREP_REGEX.test(raw)) setLocationPrep("none");
                  }}
                  placeholder="the kitchen chair"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="habit-prep">Preposition</Label>
              <Select
                value={locationPrep}
                onValueChange={(v) => setLocationPrep(v as LocationPrep)}
              >
                <SelectTrigger id="habit-prep" className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PREPOSITIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                  <SelectItem value="none">None (already in the text)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {anchors.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="habit-stack">Stack it after… <span className="text-neutral-400">(optional)</span></Label>
                <Select
                  value={stackedAfterId ?? "none"}
                  onValueChange={(v) => {
                    const id = v === "none" ? null : v;
                    setStackedAfterId(id);
                    // Stacked habits inherit the anchor's cadence.
                    const anchor = anchors.find((a) => a.id === id);
                    if (anchor) setDaysOfWeek(anchor.daysOfWeek);
                  }}
                >
                  <SelectTrigger id="habit-stack" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {anchors.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        After I {a.behavior}
                      </SelectItem>
                    ))}
                    <SelectItem value="none">No — keep it on its own schedule</SelectItem>
                  </SelectContent>
                </Select>
                {stackedAfterId && (
                  <p className="text-xs text-neutral-400">
                    Runs whenever &ldquo;{anchors.find((a) => a.id === stackedAfterId)?.behavior}&rdquo; is due — the days below are locked.
                  </p>
                )}
              </div>
            )}
            <div className={cn("space-y-1.5", stackedAfterId && "opacity-40 pointer-events-none")}>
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
                      {selected && <Check className="size-3.5" />}
                      {d.label}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Make it easy — the two-minute version</h2>
            <p className="text-sm text-neutral-500">
              What&apos;s the smallest version that still counts? This is mandatory — a habit
              you can&apos;t start in two minutes is a habit that won&apos;t start at all.
            </p>
            <Textarea
              autoFocus
              value={twoMinuteVersion}
              onChange={(e) => setTwoMinuteVersion(e.target.value)}
              placeholder="Sit down and take three slow breaths."
              rows={2}
            />
            {/\band\b/i.test(twoMinuteVersion) && (
              <p className="text-xs text-amber-600">
                Tip: it could probably be easier — try shrinking it to a single
                action, and save the rest for after the habit sticks.
              </p>
            )}
            <ChipDisclosure trigger="See examples" items={TWO_MINUTE_EXAMPLES} onPick={setTwoMinuteVersion} />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Make it satisfying</h2>
            <p className="text-sm text-neutral-500">What happens immediately afterwards? What&apos;s rewarded is repeated.</p>
            <div className="space-y-1.5">
              <Label htmlFor="habit-reward">Immediate reward <span className="text-neutral-400">(optional)</span></Label>
              <Input
                id="habit-reward"
                autoFocus
                value={reward}
                onChange={(e) => setReward(e.target.value)}
                placeholder="Check it off and enjoy your morning coffee."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="habit-bundle">Temptation bundling <span className="text-neutral-400">(optional)</span></Label>
              <Input
                id="habit-bundle"
                value={bundleNote}
                onChange={(e) => setBundleNote(e.target.value)}
                placeholder="Only listen to my favorite podcast while doing this."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="habit-env">One environment tweak <span className="text-neutral-400">(optional)</span></Label>
              <Input
                id="habit-env"
                value={environmentTweak}
                onChange={(e) => setEnvironmentTweak(e.target.value)}
                placeholder="Leave the guitar out of its case, in sight."
              />
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Review</h2>
            <p className="rounded-lg bg-neutral-50 p-3 text-sm italic">{statement}</p>
            <dl className="space-y-2 text-sm">
              <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-neutral-500">Identity</dt><dd>{identity}</dd></div>
              <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-neutral-500">Cadence</dt><dd>{DAYS.filter((d) => daysOfWeek & d.bit).map((d) => d.label).join(", ")}</dd></div>
              <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-neutral-500">Two-minute</dt><dd>{twoMinuteVersion}</dd></div>
              <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-neutral-500">Reward</dt><dd>{reward}</dd></div>
              {bundleNote && <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-neutral-500">Bundle</dt><dd>{bundleNote}</dd></div>}
              {environmentTweak && <div className="flex gap-2"><dt className="w-28 shrink-0 font-medium text-neutral-500">Environment</dt><dd>{environmentTweak}</dd></div>}
            </dl>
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
            <Button disabled={pending} onClick={submit}>{pending ? "Creating…" : "Create habit"}</Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
