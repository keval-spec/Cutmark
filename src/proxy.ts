import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "./auth.config";

// Edge-safe instance (no DB/bcrypt) used only to read the JWT session.
const { auth } = NextAuth(authConfig);

/**
 * Optimistic route protection (Next.js 16 "proxy", formerly middleware).
 * This is a UX guard — authoritative checks live in lib/authz.ts on every
 * route handler and server action.
 *
 *   /account, /design, /checkout, /cart, /invoice → any signed-in user
 *   /admin/*                          → ADMIN only
 */
export default auth((req) => {
  const { pathname, search } = req.nextUrl;
  const role = req.auth?.user?.role;

  const needsLogin = ["/account", "/admin", "/design", "/checkout", "/cart", "/invoice"].some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  if (needsLogin && !req.auth) {
    const url = new URL("/login", req.nextUrl);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (pathname.startsWith("/admin") && role !== "ADMIN") {
    return NextResponse.redirect(new URL("/account", req.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/account/:path*", "/admin/:path*", "/design/:path*", "/checkout/:path*", "/cart", "/invoice/:path*"],
};
