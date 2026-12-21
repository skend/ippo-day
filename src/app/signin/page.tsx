"use client";

import { signIn } from "next-auth/react";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Ippo</h1>
        <p className="text-xs text-neutral-400">one step a day</p>
        <p className="mt-2 text-sm text-neutral-500">
          You do not rise to the level of your goals. You fall to the level of
          your systems.
        </p>
        <button
          onClick={() => signIn("google", { redirectTo: "/today" })}
          className="mt-6 w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-700"
        >
          Continue with Google
        </button>
        <a href="/privacy" className="text-xs text-neutral-400 hover:underline">
          Privacy
        </a>
        <span className="text-xs text-neutral-300">·</span>
        <a href="/about" className="text-xs text-neutral-400 hover:underline">
          About
        </a>
      </div>
    </main>
  );
}
