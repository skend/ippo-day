# Ippo

**[ippo.day](https://ippo.day)** — one step a day.

A habit-building web app designed around James Clear's *Atomic Habits*: habits built as identity votes, tracked on a calendar that shows your progress, refined instead of abandoned when they stop working.

## What it does

- **Habits built the book's way** — a guided wizard enforcing the framework: identity ("I'm becoming a…"), implementation intention ("I will X at TIME in LOCATION"), a **mandatory** 2-minute version (make it easy), and an immediate reward (make it satisfying). Cadence per habit (daily, weekdays, or pick your days)
- **A sample library** of well-formed habits across health, money, learning, and relationships — each annotated with which of the Four Laws its design serves, so browsing them teaches the method
- **Tracking with rules** — daily check-ins, a 3-day backfill window, one flex day per week (derived, never stored), and the "never miss twice" rule with a one-tap two-minute recovery path. Any completed day counts fully; the 2-minute version is a floor, not a lesser tier
- **The vote ledger** — a GitHub-style calendar where each day is a square colored red → purple by how many habits you completed. Every square is a day's votes
- **Affirmations** — a running count of what your check-ins affirm: "28 times I affirmed *I am a runner*"
- **Habit detail** — per-habit heatmap, streak/best/adherence stats, and the habit's evolution across refinement versions
- **Refinement, not quitting** — when a habit is struggling (low adherence), the scorecard offers "what to change?" and the habit is rewritten as a new version: same habit, streak preserved
- **Friends, by invite** — invite by link only (hashed tokens, rate-limited generation); friends see only the habits you explicitly share, in *their* timezone, with streaks. Block and unfriend revoke visibility immediately
- **Google sign-in only** — habits are private by default; sharing is per-habit opt-in
- **PWA** — installable, with offline check-ins queued and replayed safely

## Stack

Next.js (App Router) + TypeScript · Tailwind + shadcn/ui · Auth.js (Google only) · Postgres on Neon (serverless adapter) + Prisma · Resend · Vercel

## The rules the app encodes

Date math and streak logic are pure, tested functions (`src/lib/streaks.ts`, `src/lib/dates.ts`). The short version:

- Day keys are the **user's local calendar date**, captured at check-in time
- Streaks count consecutive **expected** days (cadence-aware, not calendar days); flex days are transparent
- Flex: one auto-excused miss per week, but never for habits with ≤2 expected days/week
- Never-miss-twice fires on the first *unexcused* consecutive miss
- Adherence windows start at habit creation (or last refinement) and can't nag before 4 expected days exist

## Development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill in the values (Google OAuth, Neon, Resend — see `.env.example` comments). The database schema is applied with `npx prisma migrate dev` and the sample library seeds with `npx prisma db seed`.

## Status

Live and in daily use by the developer; tracking engine, progress UI, and social are complete. Remaining roadmap: refinement emails (adherence-based nudges + guided refinement wizard), the Plateau of Latent Potential visualization, and habit stacking.
