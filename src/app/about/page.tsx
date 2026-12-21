import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About — Ippo",
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">About Ippo</h1>

      {/* The character, large — the visual anchor of the page */}
      <div className="my-10 rounded-2xl border border-neutral-100 bg-white py-12 text-center">
        <div className="text-7xl font-semibold tracking-tight">一歩</div>
        <p className="mt-4 text-sm text-neutral-500">
          ippo (Japanese) — <em>one step</em>
        </p>
      </div>

      <div className="space-y-6 text-sm leading-relaxed text-neutral-700">
        <section>
          <h2 className="font-semibold text-neutral-900">One step a day</h2>
          <p className="mt-2">
            In Japanese, 一歩 is one step. The name is the whole philosophy:
            you don&apos;t need to overhaul your life today. You need to take
            one step — then take it again tomorrow.
          </p>
          <p className="mt-2">
            Every habit in Ippo has a two-minute version, because a step you
            can always take is a step you always take. Do the smallest version
            and you keep the streak, cast the vote, stay on the path. Most
            days, the small step quietly becomes the full one.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">Every check-in is a vote</h2>
          <p className="mt-2">
            Habits here are built around identity, not outcome. Not
            &ldquo;run 30 minutes&rdquo; but &ldquo;I&apos;m becoming a
            runner.&rdquo; Each day you check in is a vote for that person.
            Miss a day and the vote is only postponed — one miss is an
            accident, and the app is designed to make sure it never becomes
            two.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">Progress you can see</h2>
          <p className="mt-2">
            Your calendar fills one square at a time. Nothing to interpret,
            nothing to summarize — just a year of steps, deepening as they
            accumulate.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">The method behind it</h2>
          <p className="mt-2">
            Ippo&apos;s design follows{" "}
            <a
              href="https://jamesclear.com/atomic-habits"
              className="underline underline-offset-2"
            >
              Atomic Habits
            </a>{" "}
            by James Clear: make it obvious, make it easy, make it
            satisfying — and refine the habit when it isn&apos;t working,
            rather than blaming yourself. Habits here aren&apos;t broken
            things to fix; they&apos;re drafts to improve.
          </p>
        </section>

        <section>
          <h2 className="font-semibold text-neutral-900">A note on the characters</h2>
          <p className="mt-2">
            一歩 is the Japanese form. In Chinese, the same words read{" "}
            <strong>yī bù</strong> (一步) — also &ldquo;one step.&rdquo; Same
            idea, either way: the next step is small, and it&apos;s yours.
          </p>
        </section>
      </div>

      <p className="mt-10 text-xs text-neutral-400">
        <Link href="/privacy" className="hover:underline">Privacy</Link> ·{" "}
        <Link href="/" className="hover:underline">Home</Link>
      </p>
    </main>
  );
}
