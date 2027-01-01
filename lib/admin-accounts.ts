/**
 * 관리자 계정(admins 테이블) 조회 — 서버 전용.
 * DB 미연결(CI 등)이면 null 을 돌려 환경변수 계정으로 폴백한다.
 */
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

/** 없으면 null, DB 조회 불가면 undefined */
export async function findAdminAccount(
  username: string,
): Promise<AdminAccountRow | null | undefined> {
  try {
    const sb = createServiceClient();
    const { data, error } = await sb
      .from("admins")
      .select("*")
      .eq("username", username)
      .maybeSingle();
    if (error) return undefined;
    return (data as AdminAccountRow | null) ?? null;
  } catch {
    return undefined;
  }
}

/** DB에 등록된 계정이 로그인 차단 상태인지 (미등록·조회 불가면 false) */
export async function isAdminAccountBlocked(username: string) {
  const row = await findAdminAccount(username);
  return Boolean(row && !row.is_active);
}
