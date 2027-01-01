import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, getAdminCookieOptions } from "@/lib/admin-auth";
import { adminPath } from "@/lib/admin-path";

/** 로그인차단 등으로 세션을 끊을 때 — 쿠키 삭제 후 로그인 화면으로 */
export function GET(request: NextRequest) {
  // dev(-H 0.0.0.0)에서는 nextUrl.origin 이 0.0.0.0 이 되므로 브라우저가 보낸 Host 기준
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const origin = host ? `${request.nextUrl.protocol}//${host}` : request.nextUrl.origin;
  const login = new URL(adminPath("/login"), origin);
  login.searchParams.set("reason", "blocked");
  const res = NextResponse.redirect(login);
  res.cookies.set(ADMIN_COOKIE_NAME, "", { ...getAdminCookieOptions(0), maxAge: 0 });
  return res;
}
