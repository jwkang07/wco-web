"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AdminFormActionState } from "@/components/admin/AdminActionForm";
import { writeAuditLog } from "@/lib/admin-audit";
import { ADMIN_LIMITS, adminTooLong } from "@/lib/admin-field-limits";
import { adminPleaseEnter } from "@/lib/admin-form-focus";
import {
  ADMIN_PASSWORD_RULE,
  hashAdminPassword,
  isValidAdminPassword,
  isValidAdminUsername,
} from "@/lib/admin-password";
import { adminPath } from "@/lib/admin-path";
import { requireAdminSession } from "@/lib/admin-session";
import { isValidEmail, isValidPhone, sanitizePlainLine } from "@/lib/sanitize";
import { createServiceClient } from "@/lib/supabase/admin";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "");
}

function fail(message: string, fieldId?: string): AdminFormActionState {
  return { error: message, fieldId };
}

function isNextRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    String((error as { digest: string }).digest).startsWith("NEXT_REDIRECT")
  );
}

/** 로그인허용 계정이 이 계정 하나뿐인지 */
async function isLastActiveAccount(id: string) {
  const sb = createServiceClient();
  const { data } = await sb.from("admins").select("id").eq("is_active", true);
  const ids = (data ?? []).map((r) => String(r.id));
  return ids.length <= 1 && ids.includes(id);
}

export async function saveAdminAccountAction(
  _prev: AdminFormActionState,
  formData: FormData,
): Promise<AdminFormActionState> {
  try {
    const session = await requireAdminSession();
    const id = sanitizePlainLine(str(formData, "id"), 80);
    const isNew = !id;
    const L = ADMIN_LIMITS.adminAccount;

    const name = sanitizePlainLine(str(formData, "display_name"), L.name);
    if (!name) return fail(adminPleaseEnter("이름"), "field-name");
    if (str(formData, "display_name").trim().length > L.name) {
      return fail(adminTooLong("이름", L.name), "field-name");
    }

    const username = str(formData, "username").trim().toLowerCase();
    if (isNew) {
      if (!username) return fail(adminPleaseEnter("아이디"), "field-username");
      if (!isValidAdminUsername(username)) {
        return fail("아이디는 영문 소문자·숫자·_ 3~30자로 입력해 주세요.", "field-username");
      }
    }

    const password = str(formData, "password");
    const passwordConfirm = str(formData, "password_confirm");
    if (isNew && !password) return fail(adminPleaseEnter("비밀번호"), "field-password");
    if (password) {
      if (!isValidAdminPassword(password)) {
        return fail(`비밀번호는 ${ADMIN_PASSWORD_RULE}로 입력해 주세요.`, "field-password");
      }
      if (password !== passwordConfirm) {
        return fail("비밀번호확인이 일치하지 않습니다.", "field-password-confirm");
      }
    }

    const email = sanitizePlainLine(str(formData, "email"), L.email);
    if (email && !isValidEmail(email)) {
      return fail("올바른 이메일을 입력해 주세요.", "field-email");
    }
    const phone = sanitizePlainLine(str(formData, "phone"), L.phone);
    if (phone && !isValidPhone(phone)) {
      return fail("휴대전화번호는 숫자와 - 만 입력해 주세요.", "field-phone");
    }

    const isActive = str(formData, "is_active") !== "false";
    const sb = createServiceClient();

    if (isNew) {
      const { data: dup } = await sb
        .from("admins")
        .select("id")
        .eq("username", username)
        .maybeSingle();
      if (dup) return fail("이미 사용 중인 아이디입니다.", "field-username");

      const { data, error } = await sb
        .from("admins")
        .insert({
          username,
          display_name: name,
          password_hash: await hashAdminPassword(password),
          email,
          phone,
          is_active: isActive,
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
      const { data: current } = await sb
        .from("admins")
        .select("username, is_active")
        .eq("id", id)
        .maybeSingle();
      if (!current) return fail("관리자를 찾을 수 없습니다.");
      if (!isActive && current.is_active) {
        if (current.username === session.username) {
          return fail("본인 계정은 로그인차단할 수 없습니다.", "field-status");
        }
        if (await isLastActiveAccount(id)) {
          return fail("로그인허용 관리자가 최소 1명은 있어야 합니다.", "field-status");
        }
      }

      const payload: Record<string, unknown> = {
        display_name: name,
        email,
        phone,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      };
      if (password) payload.password_hash = await hashAdminPassword(password);
      const { error } = await sb.from("admins").update(payload).eq("id", id);
      if (error) return fail(error.message);
      await writeAuditLog({
        adminUsername: session.username,
        action: "update",
        entityType: "admins",
        entityId: id,
        summary: `관리자 수정 (${current.username}${password ? ", 비밀번호 변경" : ""})`,
      });
    }

    revalidatePath("/admin/admins");
    redirect(adminPath("/admins"));
  } catch (e) {
    if (isNextRedirect(e)) throw e;
    return fail(e instanceof Error ? e.message : "저장에 실패했습니다.");
  }
}

export async function deleteAdminAccountAction(formData: FormData) {
  const session = await requireAdminSession();
  const id = sanitizePlainLine(str(formData, "id"), 80);
  const sb = createServiceClient();
  const { data: current } = await sb
    .from("admins")
    .select("username")
    .eq("id", id)
    .maybeSingle();
  if (!current) throw new Error("관리자를 찾을 수 없습니다.");
  if (current.username === session.username) {
    throw new Error("본인 계정은 삭제할 수 없습니다.");
  }
  if (await isLastActiveAccount(id)) {
    throw new Error("로그인허용 관리자가 최소 1명은 있어야 합니다.");
  }
  const { error } = await sb.from("admins").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await writeAuditLog({
    adminUsername: session.username,
    action: "delete",
    entityType: "admins",
    entityId: id,
    summary: `관리자 삭제 (${current.username})`,
  });
  revalidatePath("/admin/admins");
  redirect(adminPath("/admins"));
}
