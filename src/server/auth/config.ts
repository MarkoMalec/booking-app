import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "~/lib/prisma";
import { redeemSignInTicket } from "~/lib/auth/tokens";

const DAY = 24 * 60 * 60;
/** "Zapamti me": the session, and the browser's two-step trust, last this long. */
export const REMEMBER_SECONDS = 90 * DAY;
/** Without "Zapamti me" a session ends after one working day. */
export const SHORT_SESSION_SECONDS = DAY / 2;

export const authConfig = {
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      // NextAuth exposes this endpoint publicly, so it never takes an e-mail
      // and password -- that would skip the second step. It only accepts the
      // one-minute ticket `completeSignIn` mints once every check has passed.
      credentials: { ticket: {} },
      authorize: async (credentials) => {
        if (typeof credentials?.ticket !== "string") return null;

        try {
          const ticket = await redeemSignInTicket(credentials.ticket);
          if (!ticket) return null;

          const user = await prisma.user.findUnique({
            where: { id: ticket.userId },
            include: {
              role: true,
              memberships: {
                where: { status: "ACTIVE" },
                include: { role: true },
                orderBy: { createdAt: "asc" },
                take: 1,
              },
            },
          });
          if (!user?.email) return null;

          const membership = user.memberships[0];
          return {
            id: user.id,
            email: user.email,
            name: user.name ?? "",
            role: membership?.role.name ?? user.role.name,
            businessId: membership?.businessId,
            remember: ticket.remember,
          };
        } catch (error) {
          console.error("Error during authentication:", error);
          return null;
        }
      },
    }),
  ],
  secret: process.env.AUTH_SECRET,
  pages: {
    signIn: "/prijava",
  },
  session: {
    strategy: "jwt",
    // The cookie's ceiling; each token carries its own end (`expiresAt`).
    maxAge: REMEMBER_SECONDS,
    updateAge: 60 * 60 * 24,
  },
  callbacks: {
    // Kept free of database access: this callback also runs inside the edge
    // middleware. A token minted before onboarding carries no businessId, which
    // is fine -- `getAuthorizationActor` falls back to the user's first active
    // membership, and authorization never trusts the token's claims anyway.
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.role = user.role;
        token.businessId = user.businessId;
        token.expiresAt =
          Date.now() +
          (user.remember ? REMEMBER_SECONDS : SHORT_SESSION_SECONDS) * 1000;
      }
      // Returning null ends the session.
      if (typeof token.expiresAt === "number" && Date.now() > token.expiresAt) {
        return null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = typeof token.id === "string" ? token.id : "";
        session.user.email = typeof token.email === "string" ? token.email : "";
        session.user.name = typeof token.name === "string" ? token.name : null;
        session.user.role = typeof token.role === "string" ? token.role : "";
        session.user.businessId =
          typeof token.businessId === "string" ? token.businessId : undefined;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
