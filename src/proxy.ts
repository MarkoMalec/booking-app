import { NextResponse } from "next/server";
import { auth } from "~/server/auth";
import {
  ACTIVE_LOCATION_COOKIE,
  ADMIN_ROUTE_BUSINESS_HEADER,
  ADMIN_ROUTE_LOCATION_HEADER,
  REQUEST_METHOD_HEADER,
  parseAdminPathname,
} from "~/lib/admin/routes";
import { ONBOARDING_PATH } from "~/lib/onboarding/paths";

const proxy = auth((req) => {
  const { nextUrl, auth: session } = req;
  const isLoggedIn = !!session;
  const { pathname } = nextUrl;

  // Authenticated APIs: stamp the method so the shared authorization helpers
  // can tell a read from a write. Authentication itself stays with the route
  // handlers, which already resolve the actor from the database.
  if (pathname.startsWith("/api/")) {
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set(REQUEST_METHOD_HEADER, req.method);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const isProtectedPage =
    pathname.startsWith("/admin") || pathname.startsWith(ONBOARDING_PATH);

  if (isProtectedPage && !isLoggedIn) {
    // Back to the page that was asked for once signed in.
    const signIn = new URL("/prijava", nextUrl.origin);
    if (pathname !== "/admin") {
      signIn.searchParams.set("callbackUrl", pathname + nextUrl.search);
    }
    return NextResponse.redirect(signIn);
  }

  const routeScope = parseAdminPathname(pathname);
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

export default proxy;

export const config = {
  matcher: [
    "/prijava",
    "/pokretanje",
    "/admin/:path*",
    "/api/admin/:path*",
    "/api/appointments/:path*",
    "/api/services/:path*",
    "/api/worker/:path*",
    "/api/workers/:path*",
    "/api/user/:path*",
    "/api/users/:path*",
  ],
};
