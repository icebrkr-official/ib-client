import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic gate: requests to protected pages without a session cookie are
 * redirected to /login before rendering. This is only a fast path — every
 * page, layout and API route still verifies the session server-side.
 * API routes are intentionally excluded (they return 401 JSON instead, and
 * uploads must not pass through the proxy body-size limit).
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.get("__session")?.value) {
    const url = new URL("/login", request.url);
    const next = request.nextUrl.pathname + request.nextUrl.search;
    if (next !== "/") url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/portal/:path*", "/accept"],
};
