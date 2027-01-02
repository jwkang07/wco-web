/**
 * 관리자 계정 1건을 admins 테이블에 등록 (이미 있으면 건너뜀).
 *
 *   SEED_ADMIN_PASSWORD='...' node scripts/seed-admin-account.mjs <username> [이름]
 *
 * 비밀번호는 저장소에 남지 않도록 환경변수로만 받는다.
 * 해시 형식은 lib/admin-password.ts 와 동일 (scrypt$N$r$p$salt$hash).
 */
import { randomBytes, scryptSync } from "crypto";
import { readFileSync } from "fs";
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

function hashPassword(password) {
  const N = 16384;
  const r = 8;
  const p = 1;
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

const username = (process.argv[2] ?? "").trim().toLowerCase();
const displayName = (process.argv[3] ?? "관리자").trim();
const password = process.env.SEED_ADMIN_PASSWORD ?? "";
if (!username || !password) {
  console.error("usage: SEED_ADMIN_PASSWORD='...' node scripts/seed-admin-account.mjs <username> [이름]");
  process.exit(1);
}

const env = loadEnv();
const client = new pg.Client({
  connectionString: pooler(env.get("SUPABASE_DB_URL") || env.get("DATABASE_URL")),
  ssl: { rejectUnauthorized: false },
});
await client.connect();
try {
  const { rowCount } = await client.query(
    `insert into public.admins (username, display_name, password_hash, is_active)
     values ($1, $2, $3, true)
     on conflict (username) do nothing`,
    [username, displayName, hashPassword(password)],
  );
  console.log(rowCount ? `OK: ${username} 등록` : `SKIP: ${username} 이미 있음`);
  const { rows } = await client.query(
    "select username, display_name, is_active, created_at from public.admins order by created_at",
  );
  console.log(rows);
} finally {
  await client.end();
}
