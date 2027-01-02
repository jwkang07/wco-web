import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isValidAdminLinkUrl,
  looksLikeUnsafeMarkup,
  sanitizePlainLine,
  sanitizePlainMultiline,
  sanitizePlainText,
} from "../../lib/sanitize.ts";

test("태그 괄호·위험 스킴·제어문자 제거", () => {
  assert.equal(sanitizePlainText("<script>alert(1)</script>"), "scriptalert(1)/script");
  assert.equal(sanitizePlainText("javascript:alert(1)"), "alert(1)");
  assert.equal(sanitizePlainText("a\u0000b\u0007c"), "abc");
  assert.equal(sanitizePlainText("  공연 문의  "), "공연 문의");
});

test("최대 길이로 자름", () => {
  assert.equal(sanitizePlainText("abcdef", 3), "abc");
  assert.equal(sanitizePlainLine("a".repeat(300)).length, 200);
});

test("한 줄 필드는 개행·연속 공백을 공백 하나로", () => {
  assert.equal(sanitizePlainLine("제목\n둘째   줄"), "제목 둘째 줄");
});

test("여러 줄 본문은 개행 유지, 빈 줄은 최대 1줄", () => {
  assert.equal(sanitizePlainMultiline("첫줄\r\n\r\n\r\n\r\n둘째  줄"), "첫줄\n\n둘째 줄");
});

test("위험 마크업 감지", () => {
  assert.equal(looksLikeUnsafeMarkup("<img src=x onerror=alert(1)>"), true);
  assert.equal(looksLikeUnsafeMarkup("javascript:void(0)"), true);
  assert.equal(looksLikeUnsafeMarkup("정기연주회 안내 (3 > 2)"), false);
});

test("관리자 링크: 빈값·#·상대경로·http(s)만", () => {
  for (const ok of ["", "#", "/contact", "https://woorico.or.kr", "http://example.com"]) {
    assert.equal(isValidAdminLinkUrl(ok), true, ok);
  }
  for (const bad of ["javascript:alert(1)", "ftp://x", "data:text/html,x", "example.com"]) {
    assert.equal(isValidAdminLinkUrl(bad), false, bad);
  }
});
