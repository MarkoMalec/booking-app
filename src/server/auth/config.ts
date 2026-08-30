import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "~/lib/prisma";
import bcrypt from "bcrypt-edge";

/**
 * Compared against when no user (or no password) matches, so a miss costs the
 * same as a wrong password. Without it, response time reveals which e-mail
 * addresses have accounts.
 */
const TIMING_EQUALIZER_HASH =
  "$2a$12$6zhL.o/koHeJ823SENYLw.hYGAwwvF/AGsNbi299eYOYzmPxDEq1q";

export const authConfig = {
  adapter: PrismaAdapter(prisma),
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        try {
          const user = await prisma.user.findUnique({
            where: {
              email: (credentials.email as string).trim().toLowerCase(),
            },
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

          // Always run one comparison, even on a miss, to keep the response
          // time independent of whether the account exists.
          const isPasswordValid = bcrypt.compareSync(
            credentials.password as string,
            user?.password ?? TIMING_EQUALIZER_HASH,
          );

          if (!user || !user.password || !isPasswordValid) {
            return null;
          }

          const membership = user.memberships[0];
          return {
            id: user.id,
            email: user.email!,
            name: user.name ?? "",
            role: membership?.role.name ?? user.role.name,
            businessId: membership?.businessId,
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
    maxAge: 60 * 60 * 24 * 14,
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
