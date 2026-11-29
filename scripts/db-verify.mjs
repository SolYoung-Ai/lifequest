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
});

await client.connect();

const tables = await client.query(
  `select c.relname as table_name, c.relrowsecurity as rls
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname='public' and c.relkind='r'
    order by 1`,
);
console.log("== public tables ==");
for (const r of tables.rows) console.log(`  ${r.table_name}  RLS=${r.rls}`);

const policies = await client.query(
  "select tablename, count(*) from pg_policies where schemaname='public' group by 1 order by 1",
);
console.log("== RLS policies ==");
for (const r of policies.rows) console.log(`  ${r.tablename}: ${r.count}`);

const buckets = await client.query("select id, public from storage.buckets order by 1");
console.log("== storage buckets ==");
for (const r of buckets.rows) console.log(`  ${r.id}  public=${r.public}`);

await client.end();
