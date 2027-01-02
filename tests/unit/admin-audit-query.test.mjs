import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AUDIT_MAX_PAGE,
  buildAuditSearchOr,
  parseAuditQueryInput,
} from "../../lib/admin-audit-query.ts";

const BS = "\\"; // 백슬래시 한 글자

test("조회 입력: 정상 값과 기본값", () => {
  assert.deepEqual(parseAuditQueryInput({ page: 2, range: "7d", q: " qa_user " }), {
    ok: true,
    page: 2,
    range: "7d",
    q: "qa_user",
  });
  assert.deepEqual(parseAuditQueryInput({}), { ok: true, page: 1, range: "30d", q: "" });
  assert.deepEqual(parseAuditQueryInput(undefined), { ok: true, page: 1, range: "30d", q: "" });
});

test("조회 입력: 기간은 7d·30d·all 만 (모르는 값을 전체로 넓히지 않음)", () => {
  for (const range of ["90d", "ALL", "", 7]) {
    assert.equal(parseAuditQueryInput({ range }).ok, false, String(range));
  }
  for (const range of ["7d", "30d", "all"]) {
    assert.equal(parseAuditQueryInput({ range }).ok, true, range);
  }
});

test("조회 입력: 페이지는 1 이상 안전 정수·상한 이하", () => {
  for (const page of [0, -1, 1.5, "2", Number.MAX_SAFE_INTEGER, AUDIT_MAX_PAGE + 1, NaN]) {
    assert.equal(parseAuditQueryInput({ page }).ok, false, String(page));
  }
  assert.equal(parseAuditQueryInput({ page: AUDIT_MAX_PAGE }).ok, true);
});

test("조회 입력: 검색어는 문자열만, 제어문자 제거·100자", () => {
  assert.equal(parseAuditQueryInput({ q: 123 }).ok, false);
  assert.equal(parseAuditQueryInput({ q: ["a"] }).ok, false);
  const r = parseAuditQueryInput({ q: "a\u0000b\nc" + "x".repeat(200) });
  assert.equal(r.ok, true);
  assert.ok(r.q.startsWith("abc"));
  assert.equal(r.q.length, 100);
});

test("검색 필터: 빈 검색어·* 만이면 조건 없음", () => {
  assert.equal(buildAuditSearchOr(""), null);
  assert.equal(buildAuditSearchOr("   "), null);
  assert.equal(buildAuditSearchOr("*"), null);
});

test("검색 필터: 밑줄·% 는 글자 그대로(LIKE 이스케이프 후 따옴표 안 이스케이프)", () => {
  // LIKE 패턴 %qa\_user% → 따옴표 안에서 \ 를 한 번 더 이스케이프 → "%qa\\_user%"
  const v = `"%qa${BS}${BS}_user%"`;
  assert.equal(buildAuditSearchOr("qa_user"), `admin_username.ilike.${v},summary.ilike.${v}`);
  const p = `"%100${BS}${BS}%%"`;
  assert.equal(buildAuditSearchOr("100%"), `admin_username.ilike.${p},summary.ilike.${p}`);
});

test("검색 필터: 쉼표·괄호·따옴표가 or() 구분자로 새지 않음", () => {
  const f = buildAuditSearchOr('관리자 수정 (qa_stale), x"y');
  // 따옴표로 감싼 값을 지우면 조건 두 개와 구분용 쉼표 하나만 남아야 한다
  const outside = f.replace(/"(?:\\.|[^"\\])*"/g, "");
  assert.equal(outside, "admin_username.ilike.,summary.ilike.");
  assert.ok(f.includes(`x${BS}"y`), "따옴표는 이스케이프");
});
