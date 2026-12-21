"use client";

import { useTransition } from "react";
import { redeemInvite } from "@/app/actions/friends";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function AcceptInviteButton({
  token,
  signedIn,
}: {
  token: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <Button
        className="mt-6"
        onClick={() => signIn("google", { redirectTo: `/invite/${token}` })}
      >
        Continue with Google to accept
      </Button>
    );
  }

  return (
    <Button
      className="mt-6"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await redeemInvite(token);
          if (result?.error) {
            // Expired mid-flight etc. — refresh to show the expiry screen.
            router.refresh();
            return;
          }
          router.push("/friends");
        })
      }
    >
      {pending ? "Accepting…" : "Accept invite"}
    </Button>
  );
}
