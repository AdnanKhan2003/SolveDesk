import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { apiError } from "@/lib/api-response";
import { UNAUTHORIZED } from "@/constants/http";

const PROTECTED_PREFIXES = ["/dashboard", "/courses", "/years", "/semesters", "/subjects", "/lessons", "/profile", "/settings"];

// Only checks that a session cookie exists. API routes verify it in withAuth.
export async function proxy(request: NextRequest) {
  const sessionToken = getSessionCookie(request);
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    if (sessionToken) {
      return NextResponse.redirect(new URL("/courses", request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const isAuthPage =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password");
  if (sessionToken && isAuthPage) {
    return NextResponse.redirect(new URL("/courses", request.url));
  }

  const isProtectedPage = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!sessionToken && isProtectedPage) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const isProtectedApi = pathname.startsWith("/api/v1");
  if (!sessionToken && isProtectedApi) {
    return apiError("Unauthorized: Please log in to access this resource", {
      status: UNAUTHORIZED,
      errors: [{ field: "auth", message: "Valid user session is required" }],
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/courses/:path*",
    "/years/:path*",
    "/semesters/:path*",
    "/subjects/:path*",
    "/lessons/:path*",
    "/profile/:path*",
    "/settings/:path*",
    "/api/v1/:path*",
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
  ],
};
