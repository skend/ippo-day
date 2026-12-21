"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  updateTimezone, updateEmailPrefs, deleteAccount,
} from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type Props = {
  email: string;
  timezone: string;
  digestEnabled: boolean;
  sendHour: number;
  unsubscribed: boolean;
};

export default function SettingsForm({
  email, timezone, digestEnabled, sendHour, unsubscribed,
}: Props) {
  const router = useRouter();
  const [tz, setTz] = useState(timezone);
  const [digest, setDigest] = useState(digestEnabled);
  const [hour, setHour] = useState(sendHour);
  const [unsub, setUnsub] = useState(unsubscribed);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const timezones = useMemoTimezones();

  function run(fn: () => Promise<{ error?: string }>, flash: string) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (result?.error) setError(result.error);
      else setSaved(flash);
    });
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      {/* Timezone */}
      <section className="mt-6 rounded-xl border border-neutral-100 p-4">
        <h2 className="text-sm font-medium text-neutral-700">Timezone</h2>
        <p className="mt-1 text-xs text-neutral-400">
          Check-ins and streaks use this calendar. {email} · changed from your browser with a prompt when they differ.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Select value={tz} onValueChange={(v) => setTz(v ?? timezone)}>
            <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
            <SelectContent>
              {timezones.map((z) => (
                <SelectItem key={z} value={z}>{z}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            disabled={pending || tz === timezone}
            onClick={() => run(() => updateTimezone(tz), "Timezone saved")}
          >
            Save
          </Button>
        </div>
      </section>

      {/* Email prefs */}
      <section className="mt-4 rounded-xl border border-neutral-100 p-4">
        <h2 className="text-sm font-medium text-neutral-700">Email</h2>
        <p className="mt-1 text-xs text-neutral-400">
          Takes effect when the email epic ships. Nothing is sent by default; at most 2 emails/week.
        </p>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <Checkbox
            checked={unsub}
            onCheckedChange={(v) => setUnsub(v === true)}
          />
          Unsubscribe from all habit emails
        </label>
        <label className="mt-2 flex items-center gap-2 text-sm">
          <Checkbox
            checked={digest}
            onCheckedChange={(v) => setDigest(v === true)}
          />
          Send me a daily digest of today&apos;s habits
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-neutral-500">Deliver around</span>
          <Select value={String(hour)} onValueChange={(v) => setHour(Number(v))}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Array.from({ length: 24 }, (_, h) => (
                <SelectItem key={h} value={String(h)}>
                  {String(h).padStart(2, "0")}:00
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-sm text-neutral-500">local time</span>
        </div>
        <Button
          size="sm"
          className="mt-3"
          disabled={pending ||
            (digest === digestEnabled && unsub === unsubscribed && hour === sendHour)}
          onClick={() => run(
            () => updateEmailPrefs({ digestEnabled: digest, sendHour: hour, unsubscribed: unsub }),
            "Email preferences saved"
          )}
        >
          Save
        </Button>
      </section>

      {/* Danger zone */}
      <section className="mt-4 rounded-xl border border-red-200 p-4">
        <h2 className="text-sm font-medium text-red-700">Delete account</h2>
        <p className="mt-1 text-xs text-red-600/80">
          Permanently deletes your account and all habits, check-ins, and friend
          connections. This cannot be undone.
        </p>
        <Button
          variant="destructive"
          size="sm"
          className="mt-3"
          disabled={pending}
          onClick={() => {
            if (!confirm("Delete your account and all data permanently?")) return;
            setError(null);
            startTransition(async () => {
              await deleteAccount();
              router.push("/");
            });
          }}
        >
          Delete my account
        </Button>
      </section>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {saved && !error && <p className="mt-3 text-sm text-green-700">{saved}</p>}
    </div>
  );
}

// Client-side list of IANA zones (browsers ship the full database).
function useMemoTimezones(): string[] {
  return useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC"];
    }
  }, []);
}
