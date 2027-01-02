"use server";

import { revalidatePath } from "next/cache";
import {
  ADMIN_DB_UNAVAILABLE_MESSAGE,
  normalizeAdminUsername,
} from "@/lib/admin-accounts";
import { writeAuditLog } from "@/lib/admin-audit";
import { ADMIN_LIMITS } from "@/lib/admin-field-limits";
import {
  ADMIN_PASSWORD_RULE_MESSAGE,
  isValidAdminEmail,
  isValidAdminPassword,
  isValidAdminPhone,
  isValidAdminUsername,
} from "@/lib/admin-account-rules";
import { hashAdminPassword } from "@/lib/admin-password";
import { requireAdminSession } from "@/lib/admin-session";
import { sanitizePlainLine } from "@/lib/sanitize";
import { createServiceClient } from "@/lib/supabase/admin";

export type AdminAccountActionResult =
  | { ok: true }
  | { ok: false; error: string; fieldId?: string };

export type AdminAccountInput = {
  /** 수정 시에만 */
  id?: string;
  name: string;
  username: string;
  password: string;
  passwordConfirm: string;
  email: string;
  phone: string;
  /**
   * 수정 시 로그인 여부를 바꿀 때만 보낸다 (등록은 항상 로그인허용).
   * 없으면 현재 값을 유지 — 오래 열어 둔 수정 화면이 그사이 다른 관리자가 한 차단을 풀지 않게.
   */
  isActive?: boolean;
};

function fail(error: string, fieldId?: string): AdminAccountActionResult {
  return { ok: false, error, fieldId };
}

const LAST_ACTIVE_MESSAGE = "로그인허용 관리자가 최소 1명은 있어야 합니다.";

function isNextRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    String((error as { digest: string }).digest).startsWith("NEXT_REDIRECT")
  );
}

/** DB 트리거(supabase/alter-admins-active-guard.sql)가 마지막 로그인허용 계정 변경을 거부한 경우 */
function isLastActiveGuardError(message: string | undefined) {
  return Boolean(message?.includes("ADMINS_LAST_ACTIVE"));
}

/** 로그인허용 계정이 이 계정 하나뿐인지 — 조회 실패 시 예외 (최종 보장은 DB 트리거) */
async function isLastActiveAccount(id: string) {
  const sb = createServiceClient();
  const { data, error } = await sb.from("admins").select("id").eq("is_active", true);
  if (error) throw new Error(ADMIN_DB_UNAVAILABLE_MESSAGE);
  const ids = (data ?? []).map((r) => String(r.id));
  return ids.length <= 1 && ids.includes(id);
}

/** 조회 실패 시 예외 — 중복 없음으로 오판하지 않음 */
async function isUsernameTaken(username: string) {
  const sb = createServiceClient();
  const { data, error } = await sb
    .from("admins")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (error) throw new Error(ADMIN_DB_UNAVAILABLE_MESSAGE);
  return Boolean(data);
}

/** 아이디 중복확인 */
export async function checkAdminUsernameAction(
  rawUsername: string,
): Promise<AdminAccountActionResult> {
  await requireAdminSession();
  const username = normalizeAdminUsername(rawUsername);
  if (!username) return fail("아이디를 입력해주세요.", "admin-username");
  if (!isValidAdminUsername(username)) {
    return fail("아이디는 영문 소문자·숫자·밑줄(_) 3~30자로 입력해주세요.", "admin-username");
  }
  try {
    if (await isUsernameTaken(username)) {
      return fail("이미 사용 중인 아이디입니다.", "admin-username");
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : ADMIN_DB_UNAVAILABLE_MESSAGE, "admin-username");
  }
  return { ok: true };
}

export async function saveAdminAccountAction(
  input: AdminAccountInput,
): Promise<AdminAccountActionResult> {
  try {
    const session = await requireAdminSession();
    const L = ADMIN_LIMITS.adminAccount;
    const id = sanitizePlainLine(input.id ?? "", 80);
    const isNew = !id;

    const password = input.password ?? "";
    if (isNew || password || input.passwordConfirm) {
      if (!isValidAdminPassword(password)) {
        return fail(ADMIN_PASSWORD_RULE_MESSAGE, "admin-password");
      }
      if (password !== input.passwordConfirm) {
        return fail("비밀번호가 일치하지 않습니다.", "admin-password-confirm");
      }
    }

    const email = sanitizePlainLine(input.email ?? "", L.email);
    if (!email) return fail("이메일을 입력해주세요.", "admin-email");
    if (!isValidAdminEmail(email)) return fail("이메일 형식이 올바르지 않습니다.", "admin-email");
    const phone = sanitizePlainLine(input.phone ?? "", L.phone);
    if (!phone) return fail("휴대전화번호를 입력해주세요.", "admin-phone");
    if (!isValidAdminPhone(phone)) {
      return fail("휴대전화번호 형식이 올바르지 않습니다.", "admin-phone");
    }

    const sb = createServiceClient();

    if (isNew) {
      const name = sanitizePlainLine(input.name ?? "", L.name);
      if (!name) return fail("이름을 입력해주세요.", "admin-name");
      const check = await checkAdminUsernameAction(input.username ?? "");
      if (!check.ok) return check;
      const username = normalizeAdminUsername(input.username);

      const { data, error } = await sb
        .from("admins")
        .insert({
          username,
          display_name: name,
          password_hash: await hashAdminPassword(password),
          email,
          phone,
          is_active: true,
        })
        .select("id")
        .single();
      if (error) return fail(error.message);
      await writeAuditLog({
        adminUsername: session.username,
        action: "create",
        entityType: "admins",
        entityId: data.id,
        summary: `관리자 등록 (${username})`,
      });
    } else {
      const { data: current, error: currentError } = await sb
        .from("admins")
        .select("username, is_active")
        .eq("id", id)
        .maybeSingle();
      if (currentError) return fail(ADMIN_DB_UNAVAILABLE_MESSAGE);
      if (!current) return fail("관리자를 찾을 수 없습니다.");
      const statusChanged =
        input.isActive !== undefined && input.isActive !== current.is_active;
      const isActive = statusChanged ? input.isActive === true : current.is_active;
      if (statusChanged && !isActive) {
        if (current.username === session.username) {
          return fail("본인 계정은 로그인차단할 수 없습니다.", "admin-login-status");
        }
        if (await isLastActiveAccount(id)) {
          return fail(LAST_ACTIVE_MESSAGE, "admin-login-status");
        }
      }

      // 이름·아이디는 수정 불가 (나무말미와 동일)
      const payload: Record<string, unknown> = {
        email,
        phone,
        updated_at: new Date().toISOString(),
      };
      // 로그인 여부를 바꾸지 않은 저장은 is_active 를 건드리지 않는다
      if (statusChanged) payload.is_active = isActive;
      if (password) payload.password_hash = await hashAdminPassword(password);
      const { error } = await sb.from("admins").update(payload).eq("id", id);
      if (error) {
        return fail(
          isLastActiveGuardError(error.message) ? LAST_ACTIVE_MESSAGE : error.message,
          "admin-login-status",
        );
      }
      await writeAuditLog({
        adminUsername: session.username,
        action: "update",
        entityType: "admins",
        entityId: id,
        summary: `관리자 수정 (${current.username}${password ? ", 비밀번호 변경" : ""})`,
      });
    }

    revalidatePath("/admin/admins");
    return { ok: true };
  } catch (e) {
    if (isNextRedirect(e)) throw e;
    return fail(e instanceof Error ? e.message : "저장에 실패했습니다.");
  }
}

/** 삭제 = 로그인 차단 (물리 삭제 없음, 나무말미와 동일) */
export async function blockAdminAccountAction(
  rawId: string,
): Promise<AdminAccountActionResult> {
  try {
    const session = await requireAdminSession();
    const id = sanitizePlainLine(rawId, 80);
    const sb = createServiceClient();
    const { data: current, error: currentError } = await sb
      .from("admins")
      .select("username")
      .eq("id", id)
      .maybeSingle();
    if (currentError) return fail(ADMIN_DB_UNAVAILABLE_MESSAGE);
    if (!current) return fail("관리자를 찾을 수 없습니다.");
    if (current.username === session.username) {
      return fail("본인 계정은 삭제(로그인차단)할 수 없습니다.");
    }
    if (await isLastActiveAccount(id)) {
      return fail(LAST_ACTIVE_MESSAGE);
    }
    const { error } = await sb
      .from("admins")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return fail(isLastActiveGuardError(error.message) ? LAST_ACTIVE_MESSAGE : error.message);
    await writeAuditLog({
      adminUsername: session.username,
      action: "status",
      entityType: "admins",
      entityId: id,
      summary: `관리자 로그인차단 (${current.username})`,
    });
    revalidatePath("/admin/admins");
    return { ok: true };
  } catch (e) {
    if (isNextRedirect(e)) throw e;
    return fail(e instanceof Error ? e.message : "처리에 실패했습니다.");
  }
}
