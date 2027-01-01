import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import {
  ADMIN_DB_UNAVAILABLE_MESSAGE,
  getAdminAccountState,
} from "@/lib/admin-accounts";
import {
  ADMIN_COOKIE_NAME,
  readAdminSession,
  type AdminSession,
} from "@/lib/admin-auth";
import { adminPath } from "@/lib/admin-path";

/**
 * 관리자 세션 + 로그인차단 확인. 민감 데이터를 읽는 페이지는 레이아웃과 별도로 직접 호출한다
 * (클라이언트 이동 시 레이아웃은 재사용될 수 있음). 같은 요청 안에서는 cache 로 한 번만 조회.
 */
export const requireAdminSession = cache(async (): Promise<AdminSession> => {
  const jar = await cookies();
  const session = await readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) redirect(adminPath("/login"));
  // 로그인차단된 계정은 기존 세션도 즉시 종료 (쿠키 삭제는 route handler 에서)
  const state = await getAdminAccountState(session.username);
  if (state === "blocked") redirect(adminPath("/session-expired"));
  if (state === "error") throw new Error(ADMIN_DB_UNAVAILABLE_MESSAGE);
  return session;
});
