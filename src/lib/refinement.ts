// Four-laws diagnosis enum values (mirrors the Prisma RefinementReason enum).
// Lives here because "use server" files may only export async functions.
export const REFINEMENT_REASONS = [
  "TOO_HARD",
  "NOT_OBVIOUS",
  "NOT_ATTRACTIVE",
  "NOT_SATISFYING",
  "SCHEDULE_CHANGED",
  "OTHER",
] as const;

export type RefinementReason = (typeof REFINEMENT_REASONS)[number];
