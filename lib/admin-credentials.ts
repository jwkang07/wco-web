/**
 * 관리자 로그인 검증.
 *
 * 1) admins 테이블에 같은 아이디가 있으면 DB 계정으로만 판단 (로그인허용 + 비밀번호 해시)
 * 2) DB에 없는 아이디거나 DB 미설정(CI 등)이면 ADMIN_USERNAME / ADMIN_PASSWORD 환경변수로 판단
 *    (ADMIN_USERNAME 미설정 시 "admin" 만 허용)
 * 3) DB가 설정돼 있는데 조회가 실패하면 로그인 거부 (fail-closed)
 */

import {
  ADMIN_DB_UNAVAILABLE_MESSAGE,
  findAdminAccount,
  normalizeAdminUsername,
} from "@/lib/admin-accounts";
import {
  isAdminPasswordConfigured,
  verifyAdminPassword,
  verifyAdminUsername,
} from "@/lib/admin-auth";
import { verifyAdminPasswordHash } from "@/lib/admin-password";

export type AdminAuthResult =
  | { ok: true; username: string }
  | { ok: false; error: string };

const INVALID = "아이디 또는 비밀번호가 올바르지 않습니다.";

export async function authenticateAdmin(
  username: string,
  password: string,
): Promise<AdminAuthResult> {
  const user = normalizeAdminUsername(username);
  if (!user || !password) return { ok: false, error: INVALID };

  const lookup = await findAdminAccount(user);
  if (lookup.status === "error") {
    return { ok: false, error: ADMIN_DB_UNAVAILABLE_MESSAGE };
  }
  if (lookup.status === "found") {
    const account = lookup.row;
    if (!(await verifyAdminPasswordHash(password, account.password_hash))) {
      return { ok: false, error: INVALID };
    }
    if (!account.is_active) {
      return { ok: false, error: "로그인이 차단된 계정입니다. 다른 관리자에게 문의해 주세요." };
    }
    return { ok: true, username: account.username };
  }

  if (!isAdminPasswordConfigured()) {
    return { ok: false, error: INVALID };
  }

  if (!verifyAdminUsername(user) || !verifyAdminPassword(password)) {
    return { ok: false, error: INVALID };
  }

  return { ok: true, username: user };
}
