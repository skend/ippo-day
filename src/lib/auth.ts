import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

// Auth.js v5, Google provider only (ADR-001).
// Session strategy: JWT (no adapter) — the Account row is still maintained
// below, keyed by (provider, providerAccountId), so a Google email change
// updates User.email instead of forking the account.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  session: { strategy: "jwt" },
  trustHost: true,
  callbacks: {
    async jwt({ token, account, user }) {
      // Runs on sign-in with the fresh Google account info.
      if (account?.provider === "google" && user) {
        const dbAccount = await prisma.account.findUnique({
          where: {
            provider_providerAccountId: {
              provider: account.provider,
              providerAccountId: account.providerAccountId,
            },
          },
          include: { user: true },
        });

        if (dbAccount) {
          // Returning user — if their Google email changed, follow it.
          if (user.email && dbAccount.user.email !== user.email) {
            await prisma.user.update({
              where: { id: dbAccount.userId },
              data: { email: user.email },
            });
          }
          token.userId = dbAccount.userId;
        } else {
          // New link: attach to an existing User by email if one exists,
          // otherwise create the User now.
          const existing = user.email
            ? await prisma.user.findUnique({ where: { email: user.email } })
            : null;

          const dbUser =
            existing ??
            (await prisma.user.create({
              data: {
                email: user.email ?? "",
                name: user.name,
                image: user.image,
              },
            }));

          await prisma.account.create({
            data: {
              userId: dbUser.id,
              type: account.type,
              provider: account.provider,
              providerAccountId: account.providerAccountId,
              refresh_token: account.refresh_token,
              access_token: account.access_token,
              expires_at: account.expires_at,
              token_type: account.token_type,
              scope: account.scope,
              id_token: account.id_token,
            },
          });
          token.userId = dbUser.id;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.userId && session.user) {
        session.user.id = token.userId as string;
      }
      return session;
    },
  },
});
