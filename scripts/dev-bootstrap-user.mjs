// 本地联调专用：创建（或复用）一个已确认的测试账号，并验证密码登录可拿到会话。
// 用法：node scripts/dev-bootstrap-user.mjs <email> [password] [name]
// 说明：仅用于本地 / 开发环境绕过邮箱确认链路；不进入前端 bundle，不用于生产放行。
import { createClient } from "@supabase/supabase-js";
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
const email = process.argv[2];
const password = process.argv[3] ?? "Dev-Pass-123456";
const name = process.argv[4] ?? "本地测试";
if (!email) {
  console.error("用法：node scripts/dev-bootstrap-user.mjs <email> [password] [name]");
  process.exit(1);
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

// 1. 注册（已存在则忽略重复注册错误）
const up = await supabase.auth.signUp({ email, password, options: { data: { name } } });
if (up.error && up.error.code !== "email_already_in_use") {
  console.error("注册失败：", up.error.message);
  process.exit(1);
}
console.log("注册完成：", email);

// 2. 直连库标记邮箱已确认（绕过确认邮件投递链路）
const client = new pg.Client({
  host: "aws-0-ap-southeast-1.pooler.supabase.com",
  port: 5432,
  user: "postgres.wnfpiztqweamdqvqynzv",
  password: env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});
await client.connect();
const confirmed = await client.query("update auth.users set email_confirmed_at = now() where email=$1", [email]);
console.log("确认标记行数：", confirmed.rowCount);
await client.end();

// 3. 验证密码登录会话
const signIn = await supabase.auth.signInWithPassword({ email, password });
if (signIn.error) {
  console.error("登录验证失败：", signIn.error.message);
  process.exit(1);
}
console.log("登录成功：会话已签发，user =", signIn.data.user?.id);
console.log("现在可在浏览器进入 /login 使用该账号登录联调。");
