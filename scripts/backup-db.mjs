/**
 * 운영 DB(public 스키마 전체 테이블) + Supabase Storage 이미지 백업.
 *
 *   npm run backup:db              # DB + Storage
 *   npm run backup:db -- --no-storage
 *
 * 결과: backups/<YYYYMMDD-HHmmss>/ (git 제외 — 문의자 개인정보·관리자 비밀번호 해시 포함, 외부 공유 금지)
 *   manifest.json        테이블별 행 수, Storage 파일 수·용량, git 커밋
 *   db/<table>.json      행 데이터 (Postgres json_agg 그대로 — 복구 시 타입 보존)
 *   storage/<bucket>/…   이미지 원본
 *   schema.sql           백업 시점 supabase/schema.sql 사본
 * 복구: scripts/restore-db.mjs (기본은 미리보기만)
 */
import { execSync } from "child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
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

function kstStamp() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}${p.month}${p.day}-${p.hour}${p.minute}${p.second}`;
}

/** 버킷 안 모든 파일 경로 (폴더는 재귀) */
async function listAll(sb, bucket, prefix = "") {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await sb.storage
      .from(bucket)
      .list(prefix, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`${bucket}/${prefix}: ${error.message}`);
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) out.push(...(await listAll(sb, bucket, path)));
      else out.push(path);
    }
    if (data.length < 1000) break;
  }
  return out;
}

const withStorage = !process.argv.includes("--no-storage");
const env = loadEnv();
const dir = join("backups", kstStamp());

const manifest = {
  createdAt: new Date().toISOString(),
  gitCommit: (() => {
    try {
      return execSync("git rev-parse --short HEAD").toString().trim();
    } catch {
      return null;
    }
  })(),
  supabaseProject: new URL(env.get("NEXT_PUBLIC_SUPABASE_URL")).hostname.split(".")[0],
  tables: {},
  storage: {},
};

const client = new pg.Client({
  connectionString: pooler(env.get("SUPABASE_DB_URL") || env.get("DATABASE_URL")),
  ssl: { rejectUnauthorized: false },
});
await client.connect();
// 접속에 성공한 뒤에만 폴더 생성 — 실패한 실행이 빈 백업 폴더를 남기지 않게
mkdirSync(join(dir, "db"), { recursive: true });
try {
  const { rows: tables } = await client.query(`
    select c.relname as name
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by 1
  `);
  // 한 트랜잭션(REPEATABLE READ)으로 모든 테이블을 같은 시점 기준으로 읽음
  await client.query("begin isolation level repeatable read read only");
  for (const { name } of tables) {
    // 테이블명은 pg_class 에서 읽은 값 — 큰따옴표로 감싸 식별자로만 사용
    const { rows } = await client.query(
      `select coalesce(json_agg(t), '[]'::json) as data from public."${name}" t`,
    );
    const data = rows[0].data;
    writeFileSync(join(dir, "db", `${name}.json`), JSON.stringify(data, null, 2));
    manifest.tables[name] = data.length;
    console.log(`db  ${name.padEnd(22)} ${String(data.length).padStart(5)}행`);
  }
  await client.query("commit");
} finally {
  await client.end();
}

if (withStorage) {
  const sb = createClient(env.get("NEXT_PUBLIC_SUPABASE_URL"), env.get("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  const { data: buckets, error } = await sb.storage.listBuckets();
  if (error) throw new Error(`Storage 버킷 조회 실패: ${error.message}`);
  for (const bucket of buckets) {
    const paths = await listAll(sb, bucket.name);
    let bytes = 0;
    for (const path of paths) {
      const { data, error: dlError } = await sb.storage.from(bucket.name).download(path);
      if (dlError) throw new Error(`${bucket.name}/${path}: ${dlError.message}`);
      const buf = Buffer.from(await data.arrayBuffer());
      const file = join(dir, "storage", bucket.name, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, buf);
      bytes += buf.length;
    }
    manifest.storage[bucket.name] = { public: bucket.public, files: paths.length, bytes };
    console.log(`img ${bucket.name.padEnd(22)} ${String(paths.length).padStart(5)}개 ${(bytes / 1024 / 1024).toFixed(1)}MB`);
  }
}

copyFileSync(join("supabase", "schema.sql"), join(dir, "schema.sql"));
writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`\nOK 백업 완료 → ${dir}`);
