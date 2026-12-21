import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import SettingsForm from "@/components/settings-form";

export const instant = false;

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/signin");

  return (
    <SettingsForm
      email={user.email}
      timezone={user.timezone}
      digestEnabled={user.digestEnabled}
      sendHour={user.sendHour}
      unsubscribed={user.unsubscribed}
    />
  );
}
