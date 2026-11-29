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
const users = await client.query(
  "select id, email, created_at from auth.users order by created_at desc limit 5",
);
console.log("== auth.users ==");
for (const u of users.rows) console.log(u.id, u.email, u.created_at?.toISOString());
const profiles = await client.query("select id, display_name, onboarding_completed from public.profiles order by created_at desc limit 5");
console.log("== profiles ==");
for (const p of profiles.rows) console.log(p.id, p.display_name, p.onboarding_completed);
await client.end();
