import { PrismaNeonHttp } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";

// Neon HTTP (serverless) driver adapter per ADR-001 ops: serverless functions +
// a direct Postgres connection exhausts the pool; the HTTP adapter is stateless.
// (PrismaNeon, the websocket variant, is available if we ever need interactive
// transactions — not required by any current flow.)
const connectionString = process.env.DATABASE_URL ?? "";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createClient(): PrismaClient {
  const adapter = new PrismaNeonHttp(connectionString, {});
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
