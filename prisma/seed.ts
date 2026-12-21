import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

import { PrismaNeonHttp } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

// Every sample is fully well-formed (ADR: samples double as onboarding copy).
// lawNotes records which of the four laws each field serves.
const LAW_NOTES = {
  statement:
    "Make it Obvious: naming a specific time and place is the implementation intention that makes the cue automatic.",
  identity:
    "Identity: each time you do this, you cast a vote for the type of person you wish to become.",
  twoMinuteVersion:
    "Make it Easy: scaled to two minutes so starting is nearly effortless — and you'll often keep going.",
  reward:
    "Make it Satisfying: what happens immediately afterwards makes the habit loop want to repeat.",
};

const SAMPLES: Array<{
  area: string;
  behavior: string;
  time: string;
  location: string;
  identity: string;
  twoMinuteVersion: string;
  reward: string;
  daysOfWeek?: number; // bitmask 1=Mon … 64=Sun; undefined = daily
}> = [
  // ── Health ──────────────────────────────────────────────────────────────
  {
    area: "health",
    behavior: "meditate for two minutes",
    time: "7:00am",
    location: "the kitchen chair",
    identity: "a calm person",
    twoMinuteVersion: "Sit down and take three slow breaths.",
    reward: "Check it off and enjoy your first coffee of the day.",
  },
  {
    area: "health",
    behavior: "do ten push-ups",
    time: "6:45am",
    location: "the bedroom floor",
    identity: "a strong person",
    twoMinuteVersion: "Do one push-up.",
    reward: "Look in the mirror and acknowledge the vote you just cast.",
  },
  {
    area: "health",
    behavior: "walk for ten minutes",
    time: "12:30pm",
    location: "around the block",
    identity: "someone who moves every day",
    twoMinuteVersion: "Step outside and walk to the corner and back.",
    reward: "Soak up a little daylight — a natural mood reward.",
  },
  {
    area: "health",
    behavior: "drink a full glass of water",
    time: "8:00am",
    location: "the kitchen",
    identity: "a hydrated person",
    twoMinuteVersion: "Drink half the glass.",
    reward: "Refill the glass and place it where tomorrow's cue lives.",
  },

  // ── Money ───────────────────────────────────────────────────────────────
  {
    area: "money",
    behavior: "record yesterday's spending",
    time: "9:00pm",
    location: "at my desk",
    identity: "a financially aware person",
    twoMinuteVersion: "Write down a single expense from today.",
    reward: "See the running total — awareness itself is the payoff.",
  },
  {
    area: "money",
    behavior: "transfer five dollars to savings",
    time: "8:30am",
    location: "on my phone",
    identity: "someone who pays their future self first",
    twoMinuteVersion: "Open the banking app.",
    reward: "Watch the savings number tick up — immediate and visible.",
  },
  {
    area: "money",
    behavior: "review my budget",
    time: "6:00pm on Sunday",
    location: "the kitchen table",
    identity: "someone who runs their money on purpose",
    twoMinuteVersion: "Open the budget and glance at this week's totals.",
    reward: "Start the week knowing exactly where you stand.",
    daysOfWeek: 64, // Sundays
  },

  // ── Learning ────────────────────────────────────────────────────────────
  {
    area: "learning",
    behavior: "read ten pages",
    time: "10:00pm",
    location: "in bed",
    identity: "a reader",
    twoMinuteVersion: "Read one page.",
    reward: "Ten quiet minutes that make falling asleep easier.",
  },
  {
    area: "learning",
    behavior: "practice Spanish with one lesson",
    time: "8:15am",
    location: "on the train",
    identity: "an emerging Spanish speaker",
    twoMinuteVersion: "Complete a single exercise.",
    reward: "The streak counter in the app — and a phrase you can use today.",
  },
  {
    area: "learning",
    behavior: "write one sentence in my journal",
    time: "9:30pm",
    location: "at my desk",
    identity: "a reflective person",
    twoMinuteVersion: "Write one honest line about today.",
    reward: "Close the notebook knowing the day is accounted for.",
  },
  {
    area: "learning",
    behavior: "practice the guitar for five minutes",
    time: "7:30pm",
    location: "the living room",
    identity: "a musician",
    twoMinuteVersion: "Play one chord progression, slowly.",
    reward: "Leave the guitar out of its case — visible cue for tomorrow.",
  },

  // ── Relationships ───────────────────────────────────────────────────────
  {
    area: "relationships",
    behavior: "message one friend I haven't talked to recently",
    time: "5:30pm",
    location: "on my phone",
    identity: "a good friend",
    twoMinuteVersion: "Send one text — even just 'thinking of you'.",
    reward: "Enjoy whatever comes back; connection is its own reward.",
    daysOfWeek: 31, // Mon–Fri
  },
  {
    area: "relationships",
    behavior: "tell my partner one specific thing I appreciated today",
    time: "7:00pm",
    location: "at home",
    identity: "a grateful partner",
    twoMinuteVersion: "Say one sentence out loud.",
    reward: "Watch their face change — instant, powerful feedback.",
  },
  {
    area: "relationships",
    behavior: "put my phone in the drawer and eat dinner with my family",
    time: "6:30pm",
    location: "the dining table",
    identity: "a present parent",
    twoMinuteVersion: "Phone in the drawer for at least the first five minutes.",
    reward: "The conversation you'd otherwise have missed.",
  },
];

async function main() {
  const adapter = new PrismaNeonHttp(process.env.DATABASE_URL ?? "", {});
  const prisma = new PrismaClient({ adapter });

  const existing = await prisma.sampleHabit.count();
  if (existing > 0) {
    console.log(`Seed skipped: ${existing} sample habits already exist.`);
    return;
  }

  const data = SAMPLES.map((s) => ({
    area: s.area,
    behavior: s.behavior,
    time: s.time,
    location: s.location,
    identity: s.identity,
    twoMinuteVersion: s.twoMinuteVersion,
    reward: s.reward,
    lawNotes: LAW_NOTES,
  }));

  await prisma.sampleHabit.createMany({ data });
  console.log(`Seeded ${data.length} sample habits.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
