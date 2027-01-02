"use client";

import { useEffect, useState } from "react";
import { listAuditLogsAction } from "@/app/admin/(panel)/audit/actions";
import { AdminEmptyTableRow } from "@/components/admin/AdminEmptyTableRow";
import { AdminListPagination } from "@/components/admin/AdminListPagination";
import { AdminPageHeader } from "@/components/admin/AdminUi";
import {
  AUDIT_RANGE_OPTIONS,
  auditActionLabel,
  auditEntityLabel,
  type AuditLogItem,
  type AuditRange,
} from "@/lib/admin-audit-labels";
import { ADMIN_LIST_PAGE_SIZE } from "@/lib/admin-pagination";
import {
  adminEmptyListMessage,
  adminEmptyLoadFailed,
} from "@/lib/admin-ui-messages";
import { formatSeoulDateTime } from "@/lib/format-seoul-date";

const DESCRIPTION = "누가 언제 무엇을 등록·수정·삭제했는지 기록입니다.";

/** 작업 이력 목록 — 기간(최근 7일·30일·전체)·검색어로 서버에서 페이지 단위 조회 (나무말미와 동일 구조) */
export function AuditListClient() {
  const [keyword, setKeyword] = useState("");
  const [range, setRange] = useState<AuditRange>("30d");
  const [applied, setApplied] = useState<{ q: string; range: AuditRange }>({
    q: "",
    range: "30d",
  });
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 조회 조건이 바뀔 때 loading 을 켜고(이벤트 핸들러), 결과가 오면 끈다
  function changePage(next: number) {
    if (next === page) return;
    setLoading(true);
    setPage(next);
  }

  useEffect(() => {
    let alive = true;
    void listAuditLogsAction({ page, q: applied.q, range: applied.range }).then((res) => {
      if (!alive) return;
      if (res.ok) {
        setItems(res.data.items);
        setTotal(res.data.total);
        setLoadError(null);
      } else {
        setLoadError(res.error);
      }
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [page, applied]);

  const totalPages = Math.max(1, Math.ceil(total / ADMIN_LIST_PAGE_SIZE));
  const hasActiveFilter = applied.q.trim() !== "";
  const rangeLabel = AUDIT_RANGE_OPTIONS.find((o) => o.value === applied.range)?.label;

  if (loadError) {
    return (
      <div>
        <AdminPageHeader title="작업 이력" description={DESCRIPTION} />
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {adminEmptyLoadFailed(loadError)}
        </div>
      </div>
    );
  }

  return (
    <div>
      <AdminPageHeader title="작업 이력" description={DESCRIPTION} />

      <section
        aria-label="검색 조건"
        className="mb-5 rounded-xl border border-black/10 bg-white p-4 sm:p-5"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setLoading(true);
            setApplied({ q: keyword, range });
            setPage(1);
          }}
          className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
        >
          <div>
            <label
              htmlFor="audit-range"
              className="mb-1.5 block text-xs font-medium text-[#6B6B6B]"
            >
              기간
            </label>
            <select
              id="audit-range"
              value={range}
              onChange={(e) => setRange(e.target.value as AuditRange)}
              className="min-w-[7rem] rounded border border-black/20 bg-white px-2 py-1.5 text-sm"
            >
              {AUDIT_RANGE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 flex-1">
            <label
              htmlFor="audit-keyword"
              className="mb-1.5 block text-xs font-medium text-[#6B6B6B]"
            >
              검색어
            </label>
            <input
              id="audit-keyword"
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="관리자 아이디 또는 내용을 입력하세요."
              className="w-full min-w-[12rem] rounded border border-black/20 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded bg-[#5a554c] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#433f38]"
          >
            조회
          </button>
        </form>
      </section>

      <section
        aria-label="작업 이력 목록"
        className="overflow-hidden rounded-xl border border-black/10 bg-white"
      >
        <p className="border-b border-black/10 px-4 py-2.5 text-xs text-[#6B6B6B]">
          {rangeLabel} · 총 {total.toLocaleString("ko-KR")}건
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] table-fixed border-collapse text-sm">
            <caption className="sr-only">
              작업 이력. {rangeLabel}. 총 {total}건. 페이지당 {ADMIN_LIST_PAGE_SIZE}건.
            </caption>
            <colgroup>
              <col className="w-14" />
              <col className="w-[12.5rem]" />
              <col className="w-36" />
              <col className="w-24" />
              <col className="w-32" />
              <col />
            </colgroup>
            <thead>
              <tr className="border-b border-black/10 bg-black/[0.03]">
                <th scope="col" className="px-3 py-3 text-center font-semibold">NO</th>
                <th scope="col" className="px-3 py-3 text-left font-semibold">시간</th>
                <th scope="col" className="px-3 py-3 text-left font-semibold">관리자</th>
                <th scope="col" className="px-3 py-3 text-center font-semibold">구분</th>
                <th scope="col" className="px-3 py-3 text-left font-semibold">메뉴</th>
                <th scope="col" className="px-3 py-3 text-left font-semibold">내용</th>
              </tr>
            </thead>
            <tbody>
              {loading || items.length === 0 ? (
                <AdminEmptyTableRow
                  colSpan={6}
                  message={loading ? "불러오는 중…" : adminEmptyListMessage("작업 이력", hasActiveFilter)}
                />
              ) : (
                items.map((item, index) => {
                  const no = total - ((page - 1) * ADMIN_LIST_PAGE_SIZE + index);
                  return (
                    <tr
                      key={item.id}
                      className="border-b border-black/[0.08] last:border-b-0"
                    >
                      <td className="h-12 px-3 text-center tabular-nums text-[#6B6B6B]">
                        {no}
                      </td>
                      <td className="h-12 px-3 whitespace-nowrap tabular-nums">
                        {formatSeoulDateTime(item.createdAt)}
                      </td>
                      <td className="h-12 px-3 break-all">{item.adminUsername}</td>
                      <td className="h-12 px-3 text-center whitespace-nowrap">
                        {auditActionLabel(item.action)}
                      </td>
                      <td className="h-12 px-3 break-all">{auditEntityLabel(item.entityType)}</td>
                      <td className="h-12 px-3 py-2 text-[#6B6B6B]">{item.summary}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <AdminListPagination
          currentPage={Math.min(page, totalPages)}
          totalPages={totalPages}
          onPageChange={changePage}
        />
      </section>
    </div>
  );
}
