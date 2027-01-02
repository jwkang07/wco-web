"use server";

import { unstable_rethrow } from "next/navigation";
import { AUDIT_RANGE_DAYS, type AuditLogItem } from "@/lib/admin-audit-labels";
import { buildAuditSearchOr, parseAuditQueryInput } from "@/lib/admin-audit-query";
import { ADMIN_LIST_PAGE_SIZE } from "@/lib/admin-pagination";
import { requireAdminSession } from "@/lib/admin-session";
import { createServiceClient } from "@/lib/supabase/admin";

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** 작업 이력 조회 (기간·검색어·페이지) — 조회 전용이라 작업 이력은 남기지 않음 */
export async function listAuditLogsAction(
  input: unknown,
): Promise<ActionResult<{ items: AuditLogItem[]; total: number }>> {
  try {
    await requireAdminSession();
    // 클라이언트가 보낸 값은 임의 값으로 보고 검증 (기간은 3가지만, 페이지는 양의 정수·상한)
    const parsed = parseAuditQueryInput(input);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const from = (parsed.page - 1) * ADMIN_LIST_PAGE_SIZE;
    const sb = createServiceClient();
    let query = sb
      .from("admin_audit_logs")
      .select("id, created_at, admin_username, action, entity_type, summary", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + ADMIN_LIST_PAGE_SIZE - 1);

    const days = AUDIT_RANGE_DAYS[parsed.range];
    if (days) {
      query = query.gte(
        "created_at",
        new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
      );
    }
    // 밑줄·괄호·쉼표가 든 아이디·내용도 글자 그대로 검색 (이스케이프 + 따옴표)
    const search = buildAuditSearchOr(parsed.q);
    if (search) query = query.or(search);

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
