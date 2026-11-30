// 阶段 6 QA：只读 schema 审计（本地/运维使用，不进入前端 bundle）。
// 单次连接、短超时、纯 SELECT，不写入任何数据。
import pg from "pg";
import fs from "node:fs";

function loadEnv() {
  const out = {};
  for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > 0) out[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return out;
}

const env = loadEnv();
const client = new pg.Client({
  host: "aws-0-ap-southeast-1.pooler.supabase.com",
  port: 5432,
  user: "postgres.wnfpiztqweamdqvqynzv",
  password: env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000,
  statement_timeout: 10000,
});

async function rows(sql) {
  const res = await client.query(sql);
  return res.rows;
}

await client.connect();
try {
  const tables = await rows(
    "select table_name from information_schema.tables where table_schema='public' order by table_name",
  );
  console.log("TABLES(" + tables.length + "):", tables.map((r) => r.table_name).join(", "));

  const rls = await rows(
    `select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
     where n.nspname='public' and c.relrowsecurity order by relname`,
  );
  console.log("RLS_ENABLED(" + rls.length + "):", rls.map((r) => r.relname).join(", "));

  const fk = await rows("select count(*)::int n from pg_constraint where contype='f'");
  console.log("FK_COUNT:", fk[0].n);

  const policies = await rows("select count(*)::int n from pg_policies where schemaname='public'");
  console.log("POLICY_COUNT:", policies[0].n);

  const biz = ["profiles","goals","skills","skill_records","quests","achievements","life_events","guides","entity_relations","xp_transactions","attachments","ai_records"];
  for (const t of biz) {
    try {
      const r = await rows(`select count(*)::int n from public.${t}`);
      console.log(`ROWS ${t}: ${r[0].n}`);
    } catch (e) {
      console.log(`ROWS ${t}: ERR ${e.message}`);
    }
  }
} finally {
  await client.end();
}
