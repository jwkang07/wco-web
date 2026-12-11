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

function poolerUrlFromDirect(databaseUrl) {
  try {
    const u = new URL(databaseUrl);
    const user = decodeURIComponent(u.username);
    const pass = decodeURIComponent(u.password);
    const projectRef = u.hostname.startsWith("db.")
      ? u.hostname.slice(3).split(".")[0]
      : null;
    if (!projectRef || !user || !pass) return null;
    return `postgresql://${user}.${projectRef}:${encodeURIComponent(pass)}@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres`;
  } catch {
    return null;
  }
}

async function connect(urls) {
  for (const url of urls) {
    if (!url) continue;
    const client = new pg.Client({
      connectionString: url,
      ssl: { rejectUnauthorized: false },
    });
    try {
      await client.connect();
      console.log("CONNECTED via", url.includes("pooler") ? "pooler" : "direct");
      return client;
    } catch (e) {
      console.log("fail", e.message);
      try {
        await client.end();
      } catch {
        /* ignore */
      }
    }
  }
  return null;
}

const env = loadEnv();
const direct = env.get("DATABASE_URL");
const client = await connect(
  [direct, poolerUrlFromDirect(direct)].filter(Boolean),
);
if (!client) {
  console.error("Could not connect");
  process.exit(1);
}

const { rows } = await client.query(`
  select table_name, column_name, data_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name in (
      'page_heroes','histories','performances','press_articles',
      'notices','musicians','faqs','inquiries','admins','admin_audit_logs'
    )
  order by table_name, ordinal_position
`);

let cur = "";
for (const r of rows) {
  if (r.table_name !== cur) {
    cur = r.table_name;
    console.log(`\n== ${cur} ==`);
  }
  console.log(`  ${r.column_name}  ${r.data_type}`);
}

await client.end();
