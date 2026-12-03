// Phase 06 QA · 只读安全扫描（不写入任何业务数据）。
// 输出：RLS 未开启表、缺 owner 策略表、授予 authenticated 的函数、内部函数暴露面、authenticated 直写表权限。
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
  statement_timeout: 15000,
});

const q = async (s) => (await client.query(s)).rows;

await client.connect();
try {
  const rlsOff = await q(`
    select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname='public' and c.relkind='r' and not c.relrowsecurity order by relname`);
  console.log("RLS_DISABLED:", rlsOff.map((r) => r.relname).join(",") || "(none)");

  const noOwner = await q(`
    select t.tablename from pg_tables t
    where t.schemaname='public'
    and not exists (select 1 from pg_policies p
      where p.schemaname='public' and p.tablename=t.tablename
      and p.qual ilike '%auth.uid%')
    order by t.tablename`);
  console.log("NO_OWNER_POLICY:", noOwner.map((r) => r.tablename).join(",") || "(none)");

  const grants = await q(`
    select p.proname, pg_get_function_identity_arguments(p.oid) as args
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
    and exists (select 1 from information_schema.role_routine_grants g
      where g.specific_schema='public' and g.routine_name=p.proname and g.grantee='authenticated')
    order by p.proname`);
  console.log("\nFUNCTIONS_GRANTED_AUTHENTICATED(" + grants.length + "):");
  for (const g of grants) console.log("  " + g.proname + "(" + g.args + ")");

  const internal = await q(`
    select p.proname, p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('apply_gold_transaction','ensure_player_assets')
    order by p.proname`);
  console.log("\nINTERNAL FN:", internal.map((r) => `${r.proname}[definer=${r.prosecdef}]`).join(","));

  const writePriv = await q(`
    select table_name, privilege_type from information_schema.role_table_grants
    where grantee='authenticated' and table_schema='public'
    and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE')
    order by table_name, privilege_type`);
  console.log("\nAUTHENTICATED DIRECT WRITE PRIVS(" + writePriv.length + "):");
  for (const r of writePriv) console.log("  " + r.table_name + " -> " + r.privilege_type);
} finally {
  await client.end();
}
