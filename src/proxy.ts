import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { apiError } from "@/lib/api-response";
import { UNAUTHORIZED } from "@/constants/http";

export async function proxy(request: NextRequest) {
  const sessionToken = getSessionCookie(request);
  const { pathname } = request.nextUrl;

  // 1. Root page "/" handling
  if (pathname === "/") {
    if (sessionToken) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 2. Auth routes: redirect already-logged-in users to /dashboard
  const isAuthPage =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password");
  if (sessionToken && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // 3. Protected UI pages: redirect unauthenticated users to /login
  const isProtectedPage =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/courses") ||
    pathname.startsWith("/subjects") ||
    pathname.startsWith("/papers") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/settings");

  if (!sessionToken && isProtectedPage) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 4. Protected API v1 endpoints: return 401 Unauthorized via standard apiError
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
    "/subjects/:path*",
    "/papers/:path*",
    "/profile/:path*",
    "/api/v1/:path*",
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
  ],
};
