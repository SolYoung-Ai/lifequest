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

const grants = await client.query(
  `select grantee, table_name, privilege_type
     from information_schema.role_table_grants
    where table_schema='public' and grantee in ('authenticated','anon')
    order by grantee, table_name, privilege_type`,
);
const byRole = {};
for (const r of grants.rows) {
  byRole[r.grantee] ??= {};
  byRole[r.grantee][r.table_name] ??= new Set();
  byRole[r.grantee][r.table_name].add(r.privilege_type);
}
for (const [role, tables] of Object.entries(byRole)) {
  console.log(`== ${role} ==`);
  for (const [t, privs] of Object.entries(tables)) console.log(`  ${t}: ${[...privs].join(",")}`);
}
if (Object.keys(byRole).length === 0) console.log("(no grants to authenticated/anon)");

const schema = await client.query(
  `select grantee, privilege_type from information_schema.role_usage_grants
    where schema_name='public'`,
);
console.log("== schema public usage ==");
for (const r of schema.rows) console.log(`  ${r.grantee}: ${r.privilege_type}`);

await client.end();
