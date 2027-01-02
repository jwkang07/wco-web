/**
 * 작업 이력 조회 입력 검증 · 검색 필터 (순수 함수 — 단위 테스트 대상, 다른 모듈 import 금지)
 */

export type AuditRangeKey = "7d" | "30d" | "all";

const RANGES: readonly AuditRangeKey[] = ["7d", "30d", "all"];
/** 페이지 상한 — 페이지당 20건 기준 20만 건. 그 이상은 잘못된 요청으로 본다 */
export const AUDIT_MAX_PAGE = 10_000;
export const AUDIT_MAX_KEYWORD = 100;

export type AuditQueryInput =
  | { ok: true; page: number; range: AuditRangeKey; q: string }
  | { ok: false; error: string };

/** 서버 액션 입력(클라이언트가 보낸 임의 값)을 검증 */
export function parseAuditQueryInput(input: unknown): AuditQueryInput {
  const raw = (input ?? {}) as { page?: unknown; range?: unknown; q?: unknown };
  const range = raw.range ?? "30d";
  if (typeof range !== "string" || !RANGES.includes(range as AuditRangeKey)) {
    return { ok: false, error: "조회 기간이 올바르지 않습니다." };
  }
  const page = raw.page ?? 1;
  if (typeof page !== "number" || !Number.isSafeInteger(page) || page < 1 || page > AUDIT_MAX_PAGE) {
    return { ok: false, error: "페이지 번호가 올바르지 않습니다." };
  }
  const q = raw.q ?? "";
  if (typeof q !== "string") return { ok: false, error: "검색어가 올바르지 않습니다." };
  return {
    ok: true,
    page,
    range: range as AuditRangeKey,
    // 제어문자만 제거하고 나머지는 입력 그대로 (밑줄·괄호·쉼표 포함 아이디·내용도 검색)
    q: q.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, AUDIT_MAX_KEYWORD),
  };
}

/**
 * 관리자 아이디·내용 부분 일치 검색용 PostgREST or() 필터. 검색어가 비면 null.
 * - LIKE 특수문자(% _ \)는 \ 로 이스케이프해 글자 그대로 찾는다
 * - PostgREST 는 like 패턴의 * 를 % 로 바꾸므로 * 는 공백으로 (와일드카드로 넓어지지 않게)
 * - 값 전체를 큰따옴표로 감싸 쉼표·괄호·점이 or() 구분자로 해석되지 않게 하고, 따옴표 안의 " \ 는 \ 로 이스케이프
 */
export function buildAuditSearchOr(q: string): string | null {
  const keyword = q.replace(/\*/g, " ").trim();
  if (!keyword) return null;
  const likePattern = `%${keyword.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const quoted = `"${likePattern.replace(/["\\]/g, (c) => `\\${c}`)}"`;
  return `admin_username.ilike.${quoted},summary.ilike.${quoted}`;
}
