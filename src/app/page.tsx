import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";

// Auth reads cookies → per-request rendering (same as the (app) layout).
export const instant = false;

export default async function Home() {
  const session = await auth();
  redirect(session?.user ? "/today" : "/signin");
}
