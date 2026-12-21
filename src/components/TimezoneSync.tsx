"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

// Browser-only value without setState-in-effect or hydration mismatch:
// server snapshot = null, client snapshot = the Intl timezone.
const subscribe = () => () => {}; // tz never changes within a session
const getClientTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
const getServerTz = () => null;

// Timezone discipline (ADR): captured via Intl at first sign-in, re-checked
// per session, prompt on mismatch. Past Entry.date values are NEVER rewritten.
// - No stored tz (UTC default) → post the browser tz silently.
// - Stored tz ≠ browser tz → ask before updating.
export default function TimezoneSync({ storedTimezone }: { storedTimezone: string }) {
  const router = useRouter();
  const [dismissed, setDismissed] = useState(false);
  const [saving, setSaving] = useState(false);

  const browserTz = useSyncExternalStore(subscribe, getClientTz, getServerTz);

  useEffect(() => {
    if (!browserTz || browserTz === storedTimezone) return;
    if (storedTimezone === "UTC") {
      // First sign-in: capture silently, no prompt.
      void fetch("/api/user/timezone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timezone: browserTz }),
      }).then(() => router.refresh());
    }
  }, [browserTz, storedTimezone, router]);

  const mismatch = browserTz !== null && browserTz !== storedTimezone && !dismissed;

  async function update(tz: string) {
    setSaving(true);
    try {
      await fetch("/api/user/timezone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timezone: tz }),
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  if (!mismatch || saving) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
      <span className="text-amber-800">
        Your timezone looks like <strong>{browserTz}</strong>, but this account uses{" "}
        <strong>{storedTimezone}</strong>. Check-ins and streaks use your timezone.
      </span>
      <button
        onClick={() => update(browserTz!)}
        className="rounded-md bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-700"
      >
        Update to {browserTz}
      </button>
      <button
        onClick={() => setDismissed(true)}
        className="text-xs text-amber-700 underline"
      >
        Keep {storedTimezone}
      </button>
    </div>
  );
}
