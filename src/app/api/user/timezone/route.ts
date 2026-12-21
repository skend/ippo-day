import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Timezone capture: the browser's Intl timezone is POSTed once per session
// (ADR: captured at first sign-in, re-checked per session; fallback prompt on
// mismatch lands in EPIC-04). Past Entry.date values are never rewritten.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as
    | { timezone?: unknown }
    | null;
  const timezone =
    typeof body?.timezone === "string" && body.timezone.length <= 64
      ? body.timezone
      : null;
  if (!timezone) {
    return NextResponse.json({ error: "Invalid timezone" }, { status: 400 });
  }
  await prisma.user.update({
    where: { id: session.user.id },
    data: { timezone },
  });
  return NextResponse.json({ ok: true });
}
