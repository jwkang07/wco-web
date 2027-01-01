"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { writeAuditLog } from "@/lib/admin-audit";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  getAdminCookieOptions,
  getConfiguredAdminUsername,
  readAdminSession,
} from "@/lib/admin-auth";
import { authenticateAdmin } from "@/lib/admin-credentials";
import { ADMIN_HOME_HREF } from "@/lib/admin-nav";
import { adminPath, isAdminPathname } from "@/lib/admin-path";

export type AdminLoginState = {
  error?: string;
};

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function rateLimit(key: string, limit = 8, timeMs = 15 * 60 * 1000) {
  const now = Date.now();
  if (loginAttempts.size >= 10_000) {
    for (const [storedKey, value] of loginAttempts) {
      if (now > value.resetAt) loginAttempts.delete(storedKey);
    }
    if (loginAttempts.size >= 10_000) {
      const oldestKey = loginAttempts.keys().next().value;
      if (oldestKey) loginAttempts.delete(oldestKey);
    }
  }
  const row = loginAttempts.get(key);
  if (!row || now > row.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + timeMs });
    return true;
  }
  row.count += 1;
  if (row.count > limit) return false;
  return true;
}

async function clientIpFromHeaders(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 80);
  }
  const realIp = h.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 80);
  return "unknown";
}

export async function adminLoginAction(
  _prev: AdminLoginState,
  formData: FormData,
): Promise<AdminLoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? ADMIN_HOME_HREF);
  const ip = await clientIpFromHeaders();

  if (
    !rateLimit(`login-ip:${ip}`, 24) ||
    !rateLimit(`login-account:${ip}:${username.toLowerCase()}`)
  ) {
    return { error: "시도 횟수가 많습니다. 잠시 후 다시 시도해 주세요." };
  }

  const auth = await authenticateAdmin(username, password);
  if (!auth.ok) return { error: auth.error };

  const token = await createAdminSessionToken(auth.username);
  const jar = await cookies();
  jar.set(ADMIN_COOKIE_NAME, token, getAdminCookieOptions());
  await writeAuditLog({
    adminUsername: auth.username,
    action: "login",
    entityType: "session",
    summary: "관리자 로그인",
  });
  redirect(isAdminPathname(next) ? next : ADMIN_HOME_HREF);
}

export async function adminLogoutAction() {
  const jar = await cookies();
  const session = await readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value);
  const username = session?.username ?? getConfiguredAdminUsername();
  jar.set(ADMIN_COOKIE_NAME, "", { ...getAdminCookieOptions(0), maxAge: 0 });
  await writeAuditLog({
    adminUsername: username,
    action: "logout",
    entityType: "session",
    summary: "관리자 로그아웃",
  });
  redirect(adminPath("/login"));
}
