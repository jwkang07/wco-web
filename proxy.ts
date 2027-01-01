import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ADMIN_DB_UNAVAILABLE_MESSAGE,
  getAdminAccountState,
} from "@/lib/admin-accounts";
import {
  ADMIN_COOKIE_NAME,
  adminInternalRewriteToken,
  readAdminSession,
  timingSafeEqualString,
} from "@/lib/admin-auth";
import { ADMIN_HOME_HREF } from "@/lib/admin-nav";
import {
  getAdminBasePath,
  isAdminPathname,
  toInternalAdminPath,
  toPublicAdminPath,
} from "@/lib/admin-path";

const ADMIN_SECURITY_HEADERS: Record<string, string> = {
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet, noimageindex",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

/** rewrite → /admin 재진입 시 /wco-console 리다이렉트 루프 방지 */
const INTERNAL_ADMIN_REWRITE = "x-wco-admin-internal";

function withAdminHeaders(response: NextResponse) {
  for (const [key, value] of Object.entries(ADMIN_SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

function rewriteToInternal(request: NextRequest, pathname: string, token: string) {
  const rewriteUrl = request.nextUrl.clone();
  rewriteUrl.pathname = pathname;
  const headers = new Headers(request.headers);
  headers.set(INTERNAL_ADMIN_REWRITE, token);
  return withAdminHeaders(
    NextResponse.rewrite(rewriteUrl, {
      request: { headers },
    }),
  );
}

export async function proxy(request: NextRequest) {
  // 공개 URL(/wco-console/…)을 /admin으로 rewrite한 뒤 proxy가 한 번 더 돌 때:
  // 외부 /admin 리다이렉트로 다시 보내지 않고 통과시킨다.
  // 표식 값은 비밀키 서명 — 외부에서 헤더를 붙여도 일치하지 않아 아래 검사를 그대로 거친다
  const internalToken = await adminInternalRewriteToken();
  const marker = request.headers.get(INTERNAL_ADMIN_REWRITE);
  if (internalToken && marker && timingSafeEqualString(marker, internalToken)) {
    return withAdminHeaders(NextResponse.next());
  }

  const { pathname } = request.nextUrl;
  const adminBase = getAdminBasePath();

  // 예전 /admin URL → 공개 경로로 보냄 (브라우저가 직접 /admin을 친 경우만)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const url = request.nextUrl.clone();
    url.pathname = toPublicAdminPath(pathname);
    return NextResponse.redirect(url);
  }

  if (!isAdminPathname(pathname)) {
    return NextResponse.next();
  }

  const internalAdmin = toInternalAdminPath(pathname);
  if (!internalAdmin) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const session = await readAdminSession(token);
  const isLoginPage =
    internalAdmin === "/admin/login" || internalAdmin === "/admin";

  if (isLoginPage) {
    if (session) {
      const url = request.nextUrl.clone();
      url.pathname = ADMIN_HOME_HREF;
      url.search = "";
      return withAdminHeaders(NextResponse.redirect(url));
    }
    return rewriteToInternal(request, "/admin/login", internalToken);
  }

  if (!session) {
    const login = request.nextUrl.clone();
    login.pathname = `${adminBase}/login`;
    login.searchParams.set("next", pathname);
    return withAdminHeaders(NextResponse.redirect(login));
  }

  // Server Action 을 제외한 모든 관리자 요청(페이지·RSC 이동·기타 POST)마다 로그인차단 여부 확인.
  // 레이아웃은 클라이언트 이동 시 재사용되므로 여기서 막는다. session-expired 는 루프 방지로 제외.
  // Server Action(저장·로그아웃)은 각 액션의 requireAdminSession 이 처리 — 그래야 Next 가
  // 로그인 이동·쿠키 정리를 올바르게 수행하고, DB 장애 중에도 로그아웃이 된다
  const isServerAction = request.method === "POST" && request.headers.has("next-action");
  if (!isServerAction && internalAdmin !== "/admin/session-expired") {
    const state = await getAdminAccountState(session.username);
    if (state === "blocked") {
      const expired = request.nextUrl.clone();
      expired.pathname = `${adminBase}/session-expired`;
      expired.search = "";
      return withAdminHeaders(NextResponse.redirect(expired));
    }
    if (state === "error") {
      return withAdminHeaders(
        new NextResponse(ADMIN_DB_UNAVAILABLE_MESSAGE, {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "30" },
        }),
      );
    }
  }

  return rewriteToInternal(request, internalAdmin, internalToken);
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/wco-console",
    "/wco-console/:path*",
  ],
};
