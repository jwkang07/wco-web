import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSeoulDate, formatSeoulDateTime } from "../../lib/format-seoul-date.ts";

test("timestamptz 는 서울 날짜로 (UTC 15시 이후는 다음 날)", () => {
  assert.equal(formatSeoulDate("2027-01-01T14:59:59Z"), "2027.01.01");
  assert.equal(formatSeoulDate("2027-01-01T15:00:00Z"), "2027.01.02");
});

test("date-only(published_on)는 시간대 변환 없이", () => {
  assert.equal(formatSeoulDate("2026-12-31"), "2026.12.31");
});

test("빈 값·잘못된 값은 빈 문자열", () => {
  assert.equal(formatSeoulDate(""), "");
  assert.equal(formatSeoulDate(null), "");
  assert.equal(formatSeoulDate("not-a-date"), "");
  assert.equal(formatSeoulDateTime(undefined), "");
  assert.equal(formatSeoulDateTime("nope"), "");
});

test("작업 이력·문의 일시는 YYYY.MM.DD HH:mm:ss (서울, 24시간제)", () => {
  assert.equal(formatSeoulDateTime("2027-01-01T15:05:09Z"), "2027.01.02 00:05:09");
  assert.equal(formatSeoulDateTime("2027-01-01T04:30:00Z"), "2027.01.01 13:30:00");
});
