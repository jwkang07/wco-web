import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME, getAdminCookieOptions } from "@/lib/admin-auth";
import { adminPath } from "@/lib/admin-path";

/** 로그인차단 등으로 세션을 끊을 때 — 쿠키 삭제 후 로그인 화면으로 */
function expire(status: 303 | 307) {
  // 상대 Location — 요청 Host 헤더에 의존하지 않아 외부 도메인으로 보내질 여지가 없음
  const res = new NextResponse(null, {
    status,
    headers: { Location: `${adminPath("/login")}?reason=blocked` },
  });
  res.cookies.set(ADMIN_COOKIE_NAME, "", { ...getAdminCookieOptions(0), maxAge: 0 });
  return res;
}

export function GET() {
  return expire(307);
}

// POST 로 넘어와도 303 — 로그인 화면은 GET 으로 열리고 원래 요청 본문이 전달되지 않음
export function POST() {
  return expire(303);
}
