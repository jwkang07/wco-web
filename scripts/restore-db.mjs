/**
 * scripts/backup-db.mjs 로 만든 백업을 DB·Storage 에 되돌린다.
 *
 *   node scripts/restore-db.mjs backups/20270102-103000                       # 미리보기(변경 없음)
 *   node scripts/restore-db.mjs backups/20270102-103000 --tables notices,faqs # 일부 테이블만 미리보기
 *   node scripts/restore-db.mjs backups/20270102-103000 --tables notices --yes
 *   node scripts/restore-db.mjs backups/20270102-103000 --storage --yes       # 이미지도 복구
 *
 * 동작
 * - 기본은 미리보기: 테이블별 "백업에만 있음 / 내용 다름 / 현재에만 있음" 건수만 출력
 * - --yes: 한 트랜잭션에서 백업 행을 기본키 기준 upsert (없으면 추가, 있으면 백업 값으로 덮어씀)
 *   백업 이후 새로 생긴 행("현재에만 있음")은 지우지 않는다
 * - --storage: 백업 이미지를 같은 경로에 업로드(덮어쓰기). 미리보기에서는 누락 파일 수만 출력
 * - 대상: 기본은 .env.local 의 DB·Supabase. 다른 곳(예: 테스트 DB)에 복구하려면
 *   RESTORE_DATABASE_URL / RESTORE_SUPABASE_URL / RESTORE_SUPABASE_SERVICE_ROLE_KEY 환경변수로 지정
 */
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join, relative, sep } from "path";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

function loadEnv() {
  const map = new Map();
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const i = t.indexOf("=");
    let v = t.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    map.set(t.slice(0, i).trim(), v);
  }
  return map;
}

function pooler(databaseUrl) {
  const u = new URL(databaseUrl);
  // 이미 pooler 주소(…pooler.supabase.com, 사용자 postgres.<ref>)면 그대로 — 직접 주소(db.<ref>.supabase.co)만 변환
  if (!u.hostname.startsWith("db.")) return databaseUrl;
  const projectRef = u.hostname.startsWith("db.")
    ? u.hostname.slice(3).split(".")[0]
    : null;
  return `postgresql://${decodeURIComponent(u.username)}.${projectRef}:${encodeURIComponent(decodeURIComponent(u.password))}@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres`;
}

const CONTENT_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  svg: "image/svg+xml",
};

function walk(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(root, p, out);
    else out.push(relative(root, p).split(sep).join("/"));
  }
  return out;
}

const args = process.argv.slice(2);
const backupDir = args.find((a) => !a.startsWith("--"));
const apply = args.includes("--yes");
const withStorage = args.includes("--storage");
const tablesArg = args.find((a) => a.startsWith("--tables"));
const onlyTables = tablesArg
  ? (tablesArg.includes("=") ? tablesArg.split("=")[1] : args[args.indexOf(tablesArg) + 1] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  : null;

if (!backupDir || !existsSync(join(backupDir, "manifest.json"))) {
  console.error("usage: node scripts/restore-db.mjs <backups/...> [--tables a,b] [--storage] [--yes]");
  process.exit(1);
}

const env = loadEnv();
const manifest = JSON.parse(readFileSync(join(backupDir, "manifest.json"), "utf8"));
const dbUrl =
  process.env.RESTORE_DATABASE_URL ||
  pooler(env.get("SUPABASE_DB_URL") || env.get("DATABASE_URL"));
const sbUrl = process.env.RESTORE_SUPABASE_URL || env.get("NEXT_PUBLIC_SUPABASE_URL");
const sbKey = process.env.RESTORE_SUPABASE_SERVICE_ROLE_KEY || env.get("SUPABASE_SERVICE_ROLE_KEY");
const targetProject = new URL(sbUrl).hostname.split(".")[0];

console.log(`백업: ${backupDir} (${manifest.createdAt}, 커밋 ${manifest.gitCommit ?? "?"}, 원본 ${manifest.supabaseProject})`);
console.log(`대상: Supabase ${targetProject}${process.env.RESTORE_DATABASE_URL ? " (RESTORE_DATABASE_URL 지정)" : " (.env.local)"}`);
console.log(apply ? "모드: 실제 복구 (--yes)\n" : "모드: 미리보기 — 변경 없음. 실제 복구는 --yes\n");

const tables = Object.keys(manifest.tables).filter((t) => !onlyTables || onlyTables.includes(t));
const unknown = (onlyTables ?? []).filter((t) => !(t in manifest.tables));
if (unknown.length) {
  console.error(`백업에 없는 테이블: ${unknown.join(", ")}`);
  process.exit(1);
}

const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  if (apply) await client.query("begin");
  for (const table of tables) {
    const rows = JSON.parse(readFileSync(join(backupDir, "db", `${table}.json`), "utf8"));
    const { rows: pkRows } = await client.query(
      `select a.attname from pg_index i
       join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
       where i.indrelid = $1::regclass and i.indisprimary`,
      [`public."${table}"`],
    );
    const pk = pkRows.map((r) => r.attname);
    if (!pk.length) throw new Error(`${table}: 기본키가 없어 복구할 수 없습니다.`);
    const { rows: colRows } = await client.query(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = $1 order by ordinal_position`,
      [table],
    );
    const cols = colRows.map((r) => r.column_name);
    const q = (c) => `"${c}"`;
    const pkJoin = pk.map((c) => `b.${q(c)} = t.${q(c)}`).join(" and ");

    // 백업 행을 테이블 타입으로 변환해 현재 데이터와 비교
    const diff = await client.query(
      `with b as (select * from json_populate_recordset(null::public."${table}", $1::json))
       select
         (select count(*) from b where not exists (select 1 from public."${table}" t where ${pkJoin}))::int as only_backup,
         (select count(*) from b join public."${table}" t on ${pkJoin}
            where row_to_json(b)::jsonb <> row_to_json(t)::jsonb)::int as changed,
         (select count(*) from public."${table}" t where not exists (select 1 from b where ${pkJoin}))::int as only_current`,
      [JSON.stringify(rows)],
    );
    const d = diff.rows[0];
    let line = `${table.padEnd(22)} 백업 ${String(rows.length).padStart(4)}행 | 백업에만 ${d.only_backup} · 내용 다름 ${d.changed} · 현재에만 ${d.only_current}`;

    if (apply && (d.only_backup || d.changed)) {
      const updates = cols.filter((c) => !pk.includes(c)).map((c) => `${q(c)} = excluded.${q(c)}`);
      await client.query(
        `insert into public."${table}" (${cols.map(q).join(", ")})
         select ${cols.map(q).join(", ")} from json_populate_recordset(null::public."${table}", $1::json)
         on conflict (${pk.map(q).join(", ")}) do ${updates.length ? `update set ${updates.join(", ")}` : "nothing"}`,
        [JSON.stringify(rows)],
      );
      line += `  → 복구 ${d.only_backup + d.changed}행`;
    }
    console.log(line);
  }
  if (apply) await client.query("commit");
} catch (e) {
  if (apply) await client.query("rollback").catch(() => {});
  console.error(`\n실패 — 변경 없이 되돌림: ${e.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}

if (withStorage && process.exitCode !== 1) {
  const sb = createClient(sbUrl, sbKey, { auth: { persistSession: false } });
  const storageRoot = join(backupDir, "storage");
  for (const bucket of existsSync(storageRoot) ? readdirSync(storageRoot) : []) {
    const files = walk(join(storageRoot, bucket));
    let missing = 0;
    let uploaded = 0;
    for (const path of files) {
      const slash = path.lastIndexOf("/");
      const folder = slash < 0 ? "" : path.slice(0, slash);
      const name = path.slice(slash + 1);
      const { data } = await sb.storage.from(bucket).list(folder, { search: name, limit: 100 });
      const exists = (data ?? []).some((f) => f.name === name);
      if (!exists) missing++;
      if (apply) {
        // contentType 을 지정하지 않으면 text/plain 으로 올라가 이미지가 깨짐
        const ext = name.split(".").pop()?.toLowerCase() ?? "";
        const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";
        const { error } = await sb.storage
          .from(bucket)
          .upload(path, readFileSync(join(storageRoot, bucket, path)), { upsert: true, contentType });
        if (error) throw new Error(`${bucket}/${path}: ${error.message}`);
        uploaded++;
      }
    }
    console.log(`img ${bucket.padEnd(18)} 백업 ${files.length}개 | 현재 없음 ${missing}${apply ? ` → 업로드 ${uploaded}` : ""}`);
  }
}

if (process.exitCode !== 1) console.log(apply ? "\nOK 복구 완료" : "\n미리보기 끝 — 실제 복구는 --yes");
