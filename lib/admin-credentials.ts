/**
 * 관리자 로그인 검증.
 *
 * 1) admins 테이블에 같은 아이디가 있으면 DB 계정으로만 판단 (로그인허용 + 비밀번호 해시)
 * 2) DB에 없는 아이디거나 DB 조회 불가(CI 등)면 ADMIN_USERNAME / ADMIN_PASSWORD 환경변수로 판단
 */

import { findAdminAccount } from "@/lib/admin-accounts";
import {
  getConfiguredAdminUsername,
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
  const user = username.trim();

  const account = user ? await findAdminAccount(user) : undefined;
  if (account) {
    if (!(await verifyAdminPasswordHash(password, account.password_hash))) {
      return { ok: false, error: INVALID };
    }
    if (!account.is_active) {
      return { ok: false, error: "로그인이 차단된 계정입니다. 다른 관리자에게 문의해 주세요." };
    }
    return { ok: true, username: account.username };
  }

  if (!isAdminPasswordConfigured()) {
    return { ok: false, error: "ADMIN_PASSWORD 환경 변수가 없습니다." };
  }

  if (!verifyAdminUsername(user) || !verifyAdminPassword(password)) {
    return { ok: false, error: INVALID };
  }

  return {
    ok: true,
    username: user || getConfiguredAdminUsername(),
  };
}
