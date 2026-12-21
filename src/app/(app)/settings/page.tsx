import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/signin");

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <section className="mt-6 rounded-xl border border-neutral-100 p-4">
        <h2 className="text-sm font-medium text-neutral-700">Account</h2>
        <p className="mt-2 text-sm text-neutral-600">{user.email}</p>
        <p className="text-xs text-neutral-400">
          Timezone: {user.timezone} (updates automatically from your browser, with a prompt)
        </p>
      </section>

      <section className="mt-4 rounded-xl border border-neutral-100 p-4">
        <h2 className="text-sm font-medium text-neutral-700">Email</h2>
        <p className="mt-2 text-sm text-neutral-500">
          Email preferences (daily digest, refinement nudges, unsubscribe) arrive
          with the refinement emails epic. Nothing is sent by default.
        </p>
      </section>

      <section className="mt-4 rounded-xl border border-neutral-100 p-4">
        <h2 className="text-sm font-medium text-neutral-700">Privacy</h2>
        <p className="mt-2 text-sm text-neutral-500">
          Your habits are private. Friends see only habits you explicitly share.
          Account deletion (with full data cascade) is available on request.
        </p>
      </section>
    </div>
  );
}
