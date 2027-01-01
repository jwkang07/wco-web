import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isAdminAccountBlocked } from "@/lib/admin-accounts";
import {
  ADMIN_COOKIE_NAME,
  readAdminSession,
  type AdminSession,
} from "@/lib/admin-auth";
import { adminPath } from "@/lib/admin-path";

export async function requireAdminSession(): Promise<AdminSession> {
  const jar = await cookies();
  const session = await readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value);
  if (!session) redirect(adminPath("/login"));
  // 로그인차단된 계정은 기존 세션도 즉시 종료 (쿠키 삭제는 route handler 에서)
  if (await isAdminAccountBlocked(session.username)) {
    redirect(adminPath("/session-expired"));
  }
  return session;
}
