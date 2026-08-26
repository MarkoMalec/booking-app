import { NextResponse } from "next/server";
import { auth } from "~/server/auth";
import {
  ACTIVE_LOCATION_COOKIE,
  ADMIN_ROUTE_BUSINESS_HEADER,
  ADMIN_ROUTE_LOCATION_HEADER,
  isLegacyAdminPathname,
  parseAdminPathname,
} from "~/lib/admin/routes";

export default auth((req) => {
  const { nextUrl, auth: session } = req;
  const isLoggedIn = !!session;
  const isSetupPage = nextUrl.pathname.startsWith("/admin");

  if (isSetupPage && !isLoggedIn) {
    const loginUrl = new URL("/prijava", nextUrl.origin);

    return NextResponse.redirect(loginUrl);
  }

  if (isLoggedIn && isLegacyAdminPathname(nextUrl.pathname)) {
    const redirectUrl = nextUrl.clone();
    redirectUrl.pathname = "/admin";
    redirectUrl.searchParams.set(
      "next",
      nextUrl.pathname.slice("/admin/".length),
    );
    return NextResponse.redirect(redirectUrl);
  }

  const routeScope = parseAdminPathname(nextUrl.pathname);
  if (isLoggedIn && routeScope) {
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set(ADMIN_ROUTE_BUSINESS_HEADER, routeScope.businessSlug);
    if (routeScope.locationSlug) {
      requestHeaders.set(ADMIN_ROUTE_LOCATION_HEADER, routeScope.locationSlug);
    }

    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    if (routeScope.locationSlug) {
      response.cookies.set(ACTIVE_LOCATION_COOKIE, routeScope.locationSlug, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/prijava", "/admin/:path*"],
};
