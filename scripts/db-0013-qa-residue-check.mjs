// 只读：核对 QA 临时账号 A/B 在业务表与 auth.users 中无残留。
import pg from "pg";
import fs from "node:fs";

const out = {};
for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const i = t.indexOf("=");
  if (i > 0) out[t.slice(0, i).trim()] = t.slice(i + 1).trim();
}
const A = "88888888-8888-8888-8888-8888888888a1";
const B = "88888888-8888-8888-8888-8888888888b2";
const client = new pg.Client({
  host: "aws-0-ap-southeast-1.pooler.supabase.com",
  port: 5432,
  user: "postgres.wnfpiztqweamdqvqynzv",
  password: out.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

const tables = [
  "profiles", "goals", "quests", "quest_completions", "skills", "skill_records",
  "achievements", "redemptions", "inventory_items", "player_equipment",
  "finance_accounts", "finance_transactions", "finance_assets", "finance_liabilities",
  "journey_entries", "life_events", "random_events", "ai_drafts",
  "game_wallets", "gold_transactions", "xp_transactions",
];
(async () => {
  await client.connect();
  let leftover = 0;
  for (const t of tables) {
    const col = t === "profiles" ? "id" : "user_id";
    const r = await client.query(`select count(*)::int as n from ${t} where ${col} in ($1,$2)`, [A, B]);
    if (r.rows[0].n > 0) { console.log(`LEFTOVER ${t}: ${r.rows[0].n}`); leftover += r.rows[0].n; }
  }
  const au = await client.query("select count(*)::int as n from auth.users where id in ($1,$2)", [A, B]);
  if (au.rows[0].n > 0) { console.log(`LEFTOVER auth.users: ${au.rows[0].n}`); leftover += au.rows[0].n; }
  console.log(leftover === 0 ? "CLEAN: 临时测试账号零残留" : `RESIDUAL=${leftover}`);
  await client.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
