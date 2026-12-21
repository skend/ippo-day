import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy — Atomic Habits",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Privacy</h1>
      <p className="mt-2 text-sm text-neutral-400">Last updated: December 2026</p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-neutral-700">
        <section>
          <h2 className="font-semibold text-neutral-900">What we store</h2>
          <p className="mt-2">
            Your account (name, email, Google profile picture), the habits you
            create, your check-in history, your timezone, and your email
            preferences. That&apos;s the list.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">Who can see your habits</h2>
          <p className="mt-2">
            Only you. Friends can see only the habits you explicitly share with
            them — sharing is off by default, per habit, and revocable at any
            time, immediately and silently.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">Emails</h2>
          <p className="mt-2">
            We send at most two emails per week: a nudge when a habit is
            struggling and a daily digest you must opt into. Every email carries
            an unsubscribe link, and you can disable all email from Settings.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">Sign-in</h2>
          <p className="mt-2">
            Sign-in is through Google only. We never see your Google password.
            If your Google email changes, your account follows it — no fork, no
            data loss.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">Deleting your data</h2>
          <p className="mt-2">
            You can delete your account from Settings at any time. That removes
            your habits, check-ins, friend connections, and every derived record
            permanently and immediately. No soft deletes, no retention window.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">What we don&apos;t do</h2>
          <p className="mt-2">
            No advertising. No selling data. No third-party analytics beyond
            error monitoring (Sentry, with personal data disabled).
          </p>
        </section>
      </div>
    </main>
  );
}
