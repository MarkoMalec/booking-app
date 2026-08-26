import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "~/lib/prisma";
import bcrypt from "bcrypt-edge";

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
              email: credentials.email as string,
            },
            include: {
              role: true,
              memberships: {
                include: { role: true },
                orderBy: { createdAt: "asc" },
                take: 1,
              },
            },
          });

          if (!user || !user.password) {
            return null;
          }

          const isPasswordValid = bcrypt.compareSync(
            credentials.password as string,
            user.password,
          );

          if (!isPasswordValid) {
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
  },
  callbacks: {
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
