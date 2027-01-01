"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AdminEmptyTableRow } from "@/components/admin/AdminEmptyTableRow";
import { AdminListPagination } from "@/components/admin/AdminListPagination";
import { AdminPageHeader } from "@/components/admin/AdminUi";
import {
  ADMIN_LIST_PAGE_SIZE,
  paginateAdminItems,
} from "@/lib/admin-pagination";
import {
  adminEmptyListMessage,
  adminEmptyLoadFailed,
} from "@/lib/admin-ui-messages";
import { compactSearchText, matchesSearchText } from "@/lib/search-text";

export type AdminAccountListItem = {
  id: string;
  href: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  isActive: boolean;
};

type SearchField = "name" | "username";

/** 관리자 관리 목록 — 나무말미 AdminAccountListClient 와 동일 구성 (구분·검색어·NO·관리자·휴대전화·이메일·로그인) */
export function AdminAccountListClient({
  items,
  loadError,
  registerHref,
}: {
  items: AdminAccountListItem[];
  loadError?: string;
  registerHref: string;
}) {
  const [searchField, setSearchField] = useState<SearchField>("name");
  const [keyword, setKeyword] = useState("");
  const [applied, setApplied] = useState({
    keyword: "",
    searchField: "name" as SearchField,
  });
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = compactSearchText(applied.keyword);
    if (!q) return items;
    return items.filter((item) =>
      matchesSearchText(
        applied.searchField === "username" ? item.username : item.name,
        q,
      ),
    );
  }, [items, applied]);

  const paged = useMemo(
    () => paginateAdminItems(filtered, page, ADMIN_LIST_PAGE_SIZE),
    [filtered, page],
  );

  const keywordPlaceholder =
    searchField === "username" ? "아이디를 입력하세요." : "이름을 입력하세요.";
  const hasActiveFilter = applied.keyword.trim() !== "";

  if (loadError) {
    return (
      <div>
        <AdminPageHeader title="관리자 관리" />
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {adminEmptyLoadFailed(loadError)}
        </div>
      </div>
    );
  }

  return (
    <div>
      <AdminPageHeader title="관리자 관리" />

      <section
        aria-label="검색 조건"
        className="mb-5 rounded-xl border border-black/10 bg-white p-4 sm:p-5"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setApplied({ keyword, searchField });
            setPage(1);
          }}
          className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
        >
          <div>
            <label
              htmlFor="admin-account-field"
              className="mb-1.5 block text-xs font-medium text-[#6B6B6B]"
            >
              구분
            </label>
            <select
              id="admin-account-field"
              value={searchField}
              onChange={(e) => setSearchField(e.target.value as SearchField)}
              className="min-w-[7rem] rounded border border-black/20 bg-white px-2 py-1.5 text-sm"
            >
              <option value="name">이름</option>
              <option value="username">아이디</option>
            </select>
          </div>
          <div className="min-w-0 flex-1">
            <label
              htmlFor="admin-account-q"
              className="mb-1.5 block text-xs font-medium text-[#6B6B6B]"
            >
              검색어
            </label>
            <input
              id="admin-account-q"
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={keywordPlaceholder}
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
        aria-label="관리자 목록"
        className="overflow-hidden rounded-xl border border-black/10 bg-white"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] table-fixed border-collapse text-sm">
            <caption className="sr-only">
              관리자 목록. 총 {paged.total}건. 페이지당 {ADMIN_LIST_PAGE_SIZE}건.
            </caption>
            <colgroup>
              <col style={{ width: "3rem" }} />
              <col />
              <col style={{ width: "9.5rem" }} />
              <col style={{ width: "14rem" }} />
              <col style={{ width: "6.5rem" }} />
            </colgroup>
            <thead>
              <tr className="border-b border-black/10 bg-black/[0.03]">
                <th scope="col" className="px-2 py-3 text-center font-semibold">
                  NO
                </th>
                <th scope="col" className="px-3 py-3 text-left font-semibold">
                  관리자
                </th>
                <th scope="col" className="px-3 py-3 text-center font-semibold whitespace-nowrap">
                  휴대전화번호
                </th>
                <th scope="col" className="px-3 py-3 text-left font-semibold">
                  이메일
                </th>
                <th scope="col" className="px-3 py-3 text-center font-semibold whitespace-nowrap">
                  로그인
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.items.length === 0 ? (
                <AdminEmptyTableRow
                  colSpan={5}
                  message={adminEmptyListMessage("관리자", hasActiveFilter)}
                />
              ) : (
                paged.items.map((item, index) => {
                  const no =
                    paged.total - ((paged.currentPage - 1) * paged.pageSize + index);
                  return (
                    <tr
                      key={item.id}
                      className="border-b border-black/[0.08] last:border-b-0"
                    >
                      <td className="h-12 px-2 text-center tabular-nums text-[#6B6B6B]">
                        {no}
                      </td>
                      <td className="h-12 max-w-0 px-3">
                        <Link
                          href={item.href}
                          className="block truncate font-medium underline-offset-2 hover:underline"
                        >
                          {`${item.name}(${item.username})`}
                        </Link>
                      </td>
                      <td className="h-12 px-3 text-center tabular-nums whitespace-nowrap">
                        {item.phone || "—"}
                      </td>
                      <td className="h-12 max-w-0 truncate px-3">{item.email || "—"}</td>
                      <td
                        className={`h-12 px-3 text-center whitespace-nowrap ${
                          item.isActive ? "" : "text-red-600"
                        }`}
                      >
                        {item.isActive ? "로그인허용" : "로그인차단"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <AdminListPagination
          currentPage={paged.currentPage}
          totalPages={paged.totalPages}
          onPageChange={setPage}
          registerHref={registerHref}
        />
      </section>
    </div>
  );
}
