import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role?: string;
    businessId?: string;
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
  }
}
