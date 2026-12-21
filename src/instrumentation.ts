import * as Sentry from "@sentry/nextjs";

// Server-side error monitoring. Inits only when SENTRY_DSN is set, so local
// dev without Sentry stays clean. The nightly email job (EPIC-08) must never
// fail silently — its route will surface here too.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      tracesSampleRate: 0.2,
    });
  }
}

export const onRequestError = Sentry.captureRequestError;
