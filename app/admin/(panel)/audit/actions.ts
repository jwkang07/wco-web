"use server";

import { unstable_rethrow } from "next/navigation";
import {
  AUDIT_RANGE_DAYS,
  type AuditLogItem,
  type AuditRange,
} from "@/lib/admin-audit-labels";
import { ADMIN_LIST_PAGE_SIZE } from "@/lib/admin-pagination";
import { requireAdminSession } from "@/lib/admin-session";
import { createServiceClient } from "@/lib/supabase/admin";

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** ilike 와일드카드(% _ \)·PostgREST or() 구분자(, ( ))는 공백으로 */
function sanitizeKeyword(raw: string) {
  return raw.replace(/[%_\\,()]/g, " ").trim().slice(0, 100);
}

/** 작업 이력 조회 (기간·검색어·페이지) — 조회 전용이라 작업 이력은 남기지 않음 */
export async function listAuditLogsAction(input: {
  page: number;
  q?: string;
  range: AuditRange;
}): Promise<ActionResult<{ items: AuditLogItem[]; total: number }>> {
  try {
    await requireAdminSession();
    const page = Math.max(1, Math.floor(input.page) || 1);
    const from = (page - 1) * ADMIN_LIST_PAGE_SIZE;
    const sb = createServiceClient();
    let query = sb
      .from("admin_audit_logs")
      .select("id, created_at, admin_username, action, entity_type, summary", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + ADMIN_LIST_PAGE_SIZE - 1);

    const days = AUDIT_RANGE_DAYS[input.range] ?? null;
    if (days) {
      query = query.gte(
        "created_at",
        new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
      );
    }
    const q = sanitizeKeyword(input.q ?? "");
    if (q) query = query.or(`admin_username.ilike.%${q}%,summary.ilike.%${q}%`);

    const { data, error, count } = await query;
    if (error) throw error;
    return {
      ok: true,
      data: {
        total: count ?? 0,
        items: (data ?? []).map((r) => ({
          id: String(r.id),
          createdAt: String(r.created_at),
          adminUsername: String(r.admin_username),
          action: String(r.action),
          entityType: String(r.entity_type),
          summary: String(r.summary ?? ""),
        })),
      },
    };
  } catch (e) {
    unstable_rethrow(e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "작업 이력을 불러오지 못했습니다.",
    };
  }
}
