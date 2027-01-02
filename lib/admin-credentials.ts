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

/**
 * 미등록 아이디도 같은 비용의 scrypt 검증을 거쳐 응답 시간으로 계정 존재가 드러나지 않게 (나무말미와 동일).
 * 고정 salt·키(비밀 아님, 어떤 비밀번호와도 일치하지 않음 — 결과는 항상 버린다).
 */
const DUMMY_HASH =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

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

  // DB 미등록(또는 DB 미설정) 아이디 — 등록 계정과 같은 비용의 해시 검증을 수행하고 결과는 버린다
  await verifyAdminPasswordHash(password, DUMMY_HASH);

  if (!isAdminPasswordConfigured()) {
    return { ok: false, error: INVALID };
  }

  if (!verifyAdminUsername(user) || !verifyAdminPassword(password)) {
    return { ok: false, error: INVALID };
  }

  return { ok: true, username: user };
}
