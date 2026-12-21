"use client";

import { useEffect } from "react";

// Posts the browser's Intl timezone once per session (mount).
// The server decides whether to update User.timezone; past entries are
// never rewritten (ADR semantics).
export default function TimezoneSync() {
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz) return;
    fetch("/api/user/timezone", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone: tz }),
    }).catch(() => {
      // Non-critical; retries next session.
    });
  }, []);
  return null;
}
