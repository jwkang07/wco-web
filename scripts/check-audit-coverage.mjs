/**
 * 관리자 쓰기 server action 의 작업이력(writeAuditLog) 누락 검사 — CI 에서 실행 (나무말미와 동일).
 *
 * app/admin/(panel)/**\/*actions.ts (actions.ts · content-actions.ts · admin-account-actions.ts)의 `export async function` 중
 * 관리자 세션을 쓰는(requireAdminSession 또는 그것을 부르는 파일 내 헬퍼) 함수가
 * writeAuditLog 를 호출하지 않으면 실패.
 * 조회성 함수는 이름 접두어로 제외한다.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = "app/admin/(panel)";
const READ_ONLY = /^(list|get|load|fetch|check|search|preview|count|next|find|enrich|ping|is)/;

function actionFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return actionFiles(p);
    return /(^|-)actions\.ts$/.test(name) ? [p] : [];
  });
}

/** export async function 단위로 본문을 자른다 (다음 export 전까지) */
function exportedFunctions(src) {
  const re = /export async function (\w+)/g;
  const hits = [...src.matchAll(re)];
  return hits.map((m, i) => ({
    name: m[1],
    body: src.slice(m.index, hits[i + 1]?.index ?? src.length),
  }));
}

function calls(body, name) {
  return new RegExp(`\\b${name}\\(`).test(body);
}

/** 파일 안에서 requireAdminSession 을 (직접·간접) 부르는 비공개 헬퍼 이름 */
function sessionHelpers(src) {
  const hits = [...src.matchAll(/^(?:async )?function (\w+)/gm)];
  const fns = hits.map((m, i) => ({
    name: m[1],
    body: src.slice(m.index, hits[i + 1]?.index ?? src.length),
  }));
  const names = new Set(["requireAdminSession"]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of fns) {
      if (names.has(f.name)) continue;
      if ([...names].some((n) => calls(f.body, n))) {
        names.add(f.name);
        grew = true;
      }
    }
  }
  return [...names];
}

const missing = [];
for (const file of actionFiles(ROOT)) {
  const src = readFileSync(file, "utf8");
  const helpers = sessionHelpers(src);
  for (const fn of exportedFunctions(src)) {
    if (READ_ONLY.test(fn.name)) continue;
    const usesAdmin = helpers.some((n) => calls(fn.body, n));
    if (usesAdmin && !fn.body.includes("writeAuditLog(")) {
      missing.push(`${file.replaceAll("\\", "/")}: ${fn.name}`);
    }
  }
}

if (missing.length) {
  console.error(`작업이력 기록 누락 ${missing.length}건 (writeAuditLog 호출 필요):`);
  for (const m of missing) console.error(`  - ${m}`);
  process.exitCode = 1;
} else {
  console.log("작업이력 기록 누락 없음");
}
