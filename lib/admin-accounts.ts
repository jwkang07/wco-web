/**
 * 관리자 계정(admins 테이블) 조회 — 서버 전용.
 *
 * DB가 설정돼 있는데 조회가 실패하면 "error" 를 돌려 인증·작업을 거부한다(fail-closed).
 * DB 자체가 설정되지 않은 환경(CI 등)만 "unconfigured" 로 환경변수 계정 폴백을 허용한다.
 */
import { getConfiguredAdminUsername } from "@/lib/admin-auth";
import { createServiceClient } from "@/lib/supabase/admin";

export type AdminAccountRow = {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  email: string;
  phone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type AdminAccountLookup =
  | { status: "found"; row: AdminAccountRow }
  | { status: "missing" }
  | { status: "unconfigured" }
  | { status: "error" };

export const ADMIN_DB_UNAVAILABLE_MESSAGE =
  "일시적인 오류로 관리자 계정을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.";

/** 아이디는 대소문자 구분 없이 소문자로 통일 (등록·로그인·시드 공통) */
export function normalizeAdminUsername(username: string) {
  return username.trim().toLowerCase();
}

export function isAdminDbConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

export async function findAdminAccount(username: string): Promise<AdminAccountLookup> {
  if (!isAdminDbConfigured()) return { status: "unconfigured" };
  try {
    const sb = createServiceClient();
    const { data, error } = await sb
      .from("admins")
      .select("*")
      .eq("username", normalizeAdminUsername(username))
      .maybeSingle();
    if (error) return { status: "error" };
    return data ? { status: "found", row: data as AdminAccountRow } : { status: "missing" };
  } catch {
    return { status: "error" };
  }
}

/**
 * 세션 주체의 현재 상태.
 * - blocked: DB에 있고 로그인차단, 또는 DB에도 없고 환경변수 계정도 아닌 세션
 * - ok: 로그인허용이거나 환경변수 계정(DB 미등록)·DB 미설정
 * - error: DB 설정됨 + 조회 실패 → 호출 측에서 거부
 */
export async function getAdminAccountState(
  username: string,
): Promise<"ok" | "blocked" | "error"> {
  if (!isAdminDbConfigured()) return "ok";
  try {
    const sb = createServiceClient();
    // 상태 확인은 is_active 만 (비밀번호 해시·연락처는 읽지 않음)
    const { data, error } = await sb
      .from("admins")
      .select("is_active")
      .eq("username", normalizeAdminUsername(username))
      .maybeSingle();
    if (error) return "error";
    if (data) return data.is_active ? "ok" : "blocked";
    // DB 미등록 세션은 지정된 환경변수 계정만 인정
    return normalizeAdminUsername(username) === normalizeAdminUsername(getConfiguredAdminUsername())
      ? "ok"
      : "blocked";
  } catch {
    return "error";
  }
}
