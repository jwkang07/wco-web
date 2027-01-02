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
import { adminEmptyLoadFailed, adminEmptySearch } from "@/lib/admin-ui-messages";
import { formatSeoulDateTime } from "@/lib/format-seoul-date";

const DESCRIPTION = "누가 언제 무엇을 등록·수정·삭제했는지 기록입니다.";

type Query = { q: string; range: AuditRange; page: number; attempt: number };

/** 작업 이력 목록 — 기간(최근 7일·30일·전체)·검색어로 서버에서 페이지 단위 조회 (나무말미와 동일 구조) */
export function AuditListClient() {
  const [keyword, setKeyword] = useState("");
  const [range, setRange] = useState<AuditRange>("30d");
  // 조회 조건 + 재시도 횟수 — 바뀔 때마다 한 번 조회
  const [query, setQuery] = useState<Query>({ q: "", range: "30d", page: 1, attempt: 0 });
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  function run(next: Partial<Query>) {
    setLoading(true);
    setQuery((prev) => ({ ...prev, ...next, attempt: prev.attempt + 1 }));
  }

  useEffect(() => {
    let alive = true;
    listAuditLogsAction({ page: query.page, q: query.q, range: query.range })
      .then((res) => {
        if (!alive) return;
        if (!res.ok) {
          setLoadError(res.error);
          setLoading(false);
          return;
        }
        const lastPage = Math.max(1, Math.ceil(res.data.total / ADMIN_LIST_PAGE_SIZE));
        // 결과가 줄어 현재 페이지가 범위를 벗어나면 마지막 페이지로 다시 조회
        if (query.page > lastPage) {
          setQuery((prev) => ({ ...prev, page: lastPage, attempt: prev.attempt + 1 }));
          return;
        }
        setItems(res.data.items);
        setTotal(res.data.total);
        setLoadError(null);
        setLoading(false);
      })
      .catch(() => {
        // 네트워크 단절 등으로 요청 자체가 실패 — 로딩을 끝내고 재시도 가능하게
        if (!alive) return;
        setLoadError("서버에 연결하지 못했습니다.");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [query]);

  const totalPages = Math.max(1, Math.ceil(total / ADMIN_LIST_PAGE_SIZE));
  const rangeLabel = AUDIT_RANGE_OPTIONS.find((o) => o.value === query.range)?.label;
  const hasKeyword = query.q.trim() !== "";

  let emptyMessage = "";
  if (!loading && !loadError && items.length === 0) {
    if (hasKeyword) emptyMessage = adminEmptySearch();
    else if (query.range !== "all") emptyMessage = `${rangeLabel} 동안 작업 이력이 없습니다.`;
    else emptyMessage = "작업 이력이 없습니다.";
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
            run({ q: keyword, range, page: 1 });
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
        aria-busy={loading}
        className="overflow-hidden rounded-xl border border-black/10 bg-white"
      >
        <div className="flex min-h-10 flex-wrap items-center gap-3 border-b border-black/10 px-4 py-2.5 text-xs text-[#6B6B6B]">
          <span data-testid="audit-summary">
            {loading
              ? "불러오는 중…"
              : loadError
                ? `${rangeLabel} · 조회 실패`
                : `${rangeLabel} · 총 ${total.toLocaleString("ko-KR")}건`}
          </span>
          {!loading && !loadError && items.length === 0 && !hasKeyword && query.range !== "all" ? (
            <button
              type="button"
              onClick={() => {
                setRange("all");
                run({ range: "all", page: 1 });
              }}
              className="rounded border border-black/20 bg-white px-2.5 py-1 text-xs font-medium text-[#262626] hover:bg-black/[0.04]"
            >
              전체 기간 보기
            </button>
          ) : null}
        </div>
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
              {loading ? (
                <AdminEmptyTableRow colSpan={6} message="불러오는 중…" />
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="px-3 py-14 text-center">
                    <p role="alert" className="text-sm text-red-700">
                      {adminEmptyLoadFailed(loadError)}
                    </p>
                    <button
                      type="button"
                      onClick={() => run({})}
                      className="mt-3 rounded border border-black/20 bg-white px-4 py-1.5 text-sm font-medium hover:bg-black/[0.04]"
                    >
                      다시 조회
                    </button>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <AdminEmptyTableRow colSpan={6} message={emptyMessage} />
              ) : (
                items.map((item, index) => {
                  const no = total - ((query.page - 1) * ADMIN_LIST_PAGE_SIZE + index);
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

        {/* 조회 중에는 이전 결과 기준 페이지로 이동하지 못하게 잠금 */}
        <div inert={loading} className={loading ? "opacity-50" : undefined}>
          <AdminListPagination
            currentPage={Math.min(query.page, totalPages)}
            totalPages={totalPages}
            onPageChange={(next) => {
              if (loading || next === query.page) return;
              run({ page: next });
            }}
          />
        </div>
      </section>
    </div>
  );
}
