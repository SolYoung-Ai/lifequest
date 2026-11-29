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
const r = await client.query("select id, email, email_confirmed_at, created_at from auth.users order by created_at desc limit 10");
console.log("users:", r.rows.length);
for (const u of r.rows) console.log(`  ${u.email}  confirmed=${u.email_confirmed_at ? "yes" : "no"}  ${u.created_at}`);
await client.end();
