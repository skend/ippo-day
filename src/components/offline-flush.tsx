"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { flushQueue } from "@/lib/offline-queue";

// Flushes the offline check-in queue on mount and on reconnect.
export default function OfflineFlush() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    async function run() {
      const n = await flushQueue();
      if (n > 0 && !cancelled) router.refresh();
    }
    void run();
    window.addEventListener("online", run, { passive: true });
    return () => {
      cancelled = true;
      window.removeEventListener("online", run);
    };
  }, [router]);

  return null;
}
