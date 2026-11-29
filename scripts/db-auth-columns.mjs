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
const cols = await client.query(
  `select column_name, is_nullable, column_default
     from information_schema.columns
    where table_schema='auth' and table_name='users'
    order by ordinal_position`,
);
for (const r of cols.rows) {
  console.log(`${r.column_name.padEnd(24)} null=${r.is_nullable}  default=${r.column_default ?? ""}`);
}
await client.end();
