import { NextResponse } from "next/server";
import { auth } from "~/server/auth";

export default auth((req) => {
  const { nextUrl, auth: session } = req;
  const isLoggedIn = !!session;
  const isSetupPage = nextUrl.pathname.startsWith("/admin");

  if (isSetupPage && !isLoggedIn) {
    const loginUrl = new URL("/prijava", nextUrl.origin);

    return NextResponse.redirect(loginUrl);
  }

  // For all other cases, allow the request to pass through
  return NextResponse.next();
});

export const config = {
  matcher: ["/prijava", "/admin/:path*"],
};
