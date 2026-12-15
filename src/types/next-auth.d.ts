import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role?: string;
    businessId?: string;
    /** "Zapamti me" at sign-in: decides how long the session lasts. */
    remember?: boolean;
  }

  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: string;
      businessId?: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
    businessId?: string;
    /** Epoch ms after which the session is over. */
    expiresAt?: number;
  }
}
