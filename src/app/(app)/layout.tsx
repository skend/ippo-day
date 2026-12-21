import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import TimezoneSync from "@/components/TimezoneSync";
import SignOutButton from "@/components/SignOutButton";

// Auth reads cookies → this segment must render per-request, not prerender.
export const instant = false;

const NAV_ITEMS = [
  { href: "/today", label: "Today" },
  { href: "/habits", label: "Habits" },
  { href: "/friends", label: "Friends" },
  { href: "/settings", label: "Settings" },
];

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/signin");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { timezone: true },
  });

  return (
    <div className="min-h-screen">
      <TimezoneSync storedTimezone={user?.timezone ?? "UTC"} />
      <header className="border-b border-neutral-200">
        <nav className="mx-auto flex max-w-3xl items-center gap-6 px-4 py-3">
          <Link
            href="/today"
            className="text-sm font-semibold tracking-tight"
          >
            Atomic Habits
          </Link>
          <div className="flex flex-1 items-center gap-4">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-sm text-neutral-600 transition hover:text-neutral-900"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <SignOutButton />
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
}
