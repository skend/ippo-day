# Atomic Habits App

A web app for building good habits using the methodology from James Clear's *Atomic Habits*.

**Status: work in progress** — under active development, not ready for use.

## Goals

- **Create habits the book's way** — a guided wizard enforcing the core framework: identity ("I'm becoming a…"), implementation intention ("I will X at TIME in LOCATION"), a mandatory 2-minute version (make it easy), and an immediate reward (make it satisfying)
- **Sample habit library** — pre-seeded, well-formed habits across health, money, learning, and relationships, each annotated with which of the Four Laws its design serves
- **Faithful tracking** — daily check-ins with streaks, a 3-day backfill window, one flex day per week, and the "never miss twice" rule with a one-tap two-minute recovery path
- **Progress that motivates** — weekly scorecard, identity votes, habit heatmap, and a Plateau of Latent Potential visualization
- **Google sign-in** — habits are private to your account
- **Friends** — invite by link; friends see only the habits you choose to share, with status and streaks
- **Refinement loop** — when a habit isn't sticking (low adherence), the app emails a gentle nudge linking to a guided wizard that diagnoses *which law broke* and rewrites the habit — same habit, new version, streak preserved

## Stack

Next.js (App Router) + TypeScript · Tailwind + shadcn/ui · Auth.js (Google) · Postgres on Neon + Prisma · Resend · Vercel

## Development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill in the values (see `tasks/EPIC-01`). Requires Google OAuth test-user status during development.

## Roadmap

Development is tracked as epics in `tasks/` (gitignored): accounts → scaffold/auth → habit creation → tracking engine → progress UI → deploy/dogfood → social → refinement emails.
