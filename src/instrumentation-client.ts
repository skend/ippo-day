"use client";

import * as Sentry from "@sentry/nextjs";

// Client-side error monitoring; inits only when the public DSN is present.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    tracesSampleRate: 0.1,
  });
}
