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
  "select table_name from information_schema.tables where table_schema='public' order by 1",
);
console.log("tables:", tables.rows.map((x) => x.table_name).join(", ") || "(none)");
const funcs = await client.query(
  "select proname from pg_proc where pronamespace='public'::regnamespace order by 1",
);
console.log("functions:", funcs.rows.map((x) => x.proname).join(", ") || "(none)");
await client.end();
