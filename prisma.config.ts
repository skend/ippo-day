import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

// Prisma 7 does not auto-load env files; load the same file Next.js uses.
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Fallback instead of env() so `prisma generate` works without a DB
    // (e.g. type-checking in CI). Commands that touch the DB need the real value.
    url: process.env.DATABASE_URL ?? "",
  },
});
