// 应用指定迁移文件到 Supabase Postgres（本地迁移工具，不进入前端 bundle）。
// 用法：node scripts/apply-migration.mjs supabase/migrations/0001_core_schema.sql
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
const file = process.argv[2];
if (!file) {
  console.error("用法：node scripts/apply-migration.mjs <migration.sql>");
  process.exit(1);
}
const sql = fs.readFileSync(file, "utf8");

const client = new pg.Client({
  host: "aws-0-ap-southeast-1.pooler.supabase.com",
  port: 5432,
  user: "postgres.wnfpiztqweamdqvqynzv",
  password: env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

await client.connect();
try {
  await client.query(sql);
  console.log("migration applied:", file);
} catch (err) {
  console.error("migration failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
