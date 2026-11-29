// 本地数据库连通性检查（仅开发/迁移使用，不进入前端 bundle）。
import pg from "pg";
import fs from "node:fs";

function loadEnv() {
  const out = {};
  for (const line of fs.readFileSync(".env.local", "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const i = trimmed.indexOf("=");
    if (i > 0) out[trimmed.slice(0, i).trim()] = trimmed.slice(i + 1).trim();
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
const res = await client.query("select version() as v, current_database() as db");
console.log("connected:", res.rows[0].db, res.rows[0].v.slice(0, 40));
await client.end();
