import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  AUDIT_RANGE_DAYS,
  AUDIT_RANGE_OPTIONS,
  auditActionLabel,
  auditEntityLabel,
} from "../../lib/admin-audit-labels.ts";

/** 코드에서 writeAuditLog 에 넘기는 action·entityType 리터럴 전부 */
function auditKeys() {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(name)) files.push(p);
    }
  };
  walk("app");
  walk("lib");
  const actions = new Set();
  const entities = new Set();
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/writeAuditLog\(\{[\s\S]*?\}\)/g)) {
      const a = m[0].match(/action:\s*"([^"]+)"/);
      const e = m[0].match(/entityType:\s*"([^"]+)"/);
      if (a) actions.add(a[1]);
      if (e) entities.add(e[1]);
    }
  }
  return { actions: [...actions], entities: [...entities] };
}

test("작업 이력에 기록되는 모든 구분·메뉴에 한글 라벨이 있다", () => {
  const { actions, entities } = auditKeys();
  assert.ok(actions.length >= 5 && entities.length >= 9, "기록 키를 찾지 못함");
  for (const a of actions) assert.notEqual(auditActionLabel(a), a, `구분 라벨 없음: ${a}`);
  for (const e of entities) assert.notEqual(auditEntityLabel(e), e, `메뉴 라벨 없음: ${e}`);
});

test("모르는 키는 원문 그대로 (화면이 깨지지 않게)", () => {
  assert.equal(auditActionLabel("archive"), "archive");
  assert.equal(auditEntityLabel("unknown_table"), "unknown_table");
});

test("기간 구분: 최근 7일 · 최근 30일 · 전체", () => {
  assert.deepEqual(
    AUDIT_RANGE_OPTIONS.map((o) => o.label),
    ["최근 7일", "최근 30일", "전체"],
  );
  assert.deepEqual(AUDIT_RANGE_DAYS, { "7d": 7, "30d": 30, all: null });
});
