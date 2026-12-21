"use client";

import { signOut } from "next-auth/react";

export default function SignOutButton() {
  return (
    <button
      onClick={() => signOut({ redirectTo: "/signin" })}
      className="text-sm text-neutral-400 transition hover:text-neutral-900"
    >
      Sign out
    </button>
  );
}
