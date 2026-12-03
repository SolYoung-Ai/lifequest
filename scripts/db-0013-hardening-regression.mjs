// Phase 06 QA · 0013 安全加固隔离回归（真实库，全程 ROLLBACK，不留残留）。
// 在事务内 apply 0013 迁移，验证：
//   1) unlock_eligibility_achievements：本账号调用放行；跨账号调用抛 42501。
//   2) 内部 definer 路径（complete_quest → unlock）归属一致，不被误拦。
//   3) ensure_player_assets：收回 authenticated EXECUTE 后，前端角色直接调用被拒；
//      owner（postgres）内部调用正常。
// 验证通过后才允许把 0013 提交到生产；任何 FAIL 均 rollback，不落库。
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
const A = "88888888-8888-8888-8888-8888888888a1";
const B = "88888888-8888-8888-8888-8888888888b2";

const client = new pg.Client({
  host: "aws-0-ap-southeast-1.pooler.supabase.com",
  port: 5432,
  user: "postgres.wnfpiztqweamdqvqynzv",
  password: env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000,
  statement_timeout: 30000,
});

const log = (m) => console.log(new Date().toISOString(), m);

let pass = 0;
let fail = 0;
function check(name, ok, detail = "") {
  if (ok) { pass += 1; console.log(`PASS  ${name}${detail ? " — " + detail : ""}`); }
  else { fail += 1; console.log(`FAIL  ${name}${detail ? " — " + detail : ""}`); }
}
const scalar = async (sql, params = []) => (await client.query(sql, params)).rows[0];

async function expectError(label, fn, expectCode) {
  await client.query("savepoint sp");
  try {
    await fn();
    check(label, false, "未按预期抛错");
  } catch (e) {
    const ok = !expectCode || e.code === expectCode || e.message.includes(expectCode);
    check(label, ok, `${e.message} (${e.code ?? "?"})`);
  }
  await client.query("rollback to savepoint sp");
}

const asUser = async (uid) => {
  await client.query("reset role");
  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${uid}"}'`);
};

await client.connect();
try {
  await client.query("begin");

  // ---- 在事务内应用 0013 加固迁移（可随事务回滚） ----
  const sql0013 = fs.readFileSync("supabase/migrations/0013_security_hardening.sql", "utf8");
  await client.query(sql0013);
  log("applied 0013");

  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'qa-a13@test.local','authenticated','x',now())", [A],
  );
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'qa-b13@test.local','authenticated','x',now())", [B],
  );
  log("users inserted");

  // superuser 造 A 业务数据（目标 / 技能 / 任务）
  const goal = await scalar(
    `insert into public.goals (user_id, category, title, status, priority, manual_progress)
     values ($1,'action','QA 目标 13','active',3,0) returning id`, [A]);
  const skill = await scalar(
    `insert into public.skills (user_id, name, category, level, xp, status)
     values ($1,'剪辑 13','创造',1,0,'active') returning id`, [A]);
  const quest1 = await scalar(
    `insert into public.quests (user_id, title, type, status, difficulty, xp_reward, skill_id, goal_id)
     values ($1,'QA 任务 13','main','open','easy',20,$2,$3) returning id`, [A, skill.id, goal.id]);
  log("fixtures ready");

  // ============ 1) 归属校验：本账号放行 ============
  await asUser(A);
  log("as A");
  const own = await scalar("select public.unlock_eligibility_achievements($1) r", [A]);
  check("归属·A 调本账号解锁函数放行", Array.isArray(own.r), `returned=${JSON.stringify(own.r)}`);

  // ============ 2) 内部 definer/invoker 路径不被误拦 ============
  const rc = await scalar("select public.complete_quest($1) r", [quest1.id]);
  check("内部路径·complete_quest 完成任务成功", rc.r.already_done === false, `xp=${rc.r.xp}`);
  const ach = await scalar(
    "select count(*)::int n from public.achievements where user_id=$1 and code='first_quest'", [A]);
  check("内部路径·成就 first_quest 正常解锁", ach.n === 1, `rows=${ach.n}`);

  // ============ 3) 跨账号调用被拒 42501 ============
  await asUser(B);
  const diag = await scalar(
    "select current_role role, auth.uid() uid, (auth.uid() is distinct from $1) forbidden", [A]);
  log("diag B session: " + JSON.stringify(diag));
  await expectError("归属·B 调 A 的解锁函数被拒 42501",
    () => scalar("select public.unlock_eligibility_achievements($1) r", [A]), "42501");

  // ============ 4) ensure_player_assets 授权收口 ============
  await expectError("收口·authenticated 直接调 ensure_player_assets 被拒",
    () => scalar("select public.ensure_player_assets($1)", [A]), "42501");

  await client.query("reset role");
  await scalar("select public.ensure_player_assets($1)", [B]);
  const walletB = await scalar(
    "select count(*)::int n from public.game_wallets where user_id=$1", [B]);
  check("收口·owner 内部调 ensure_player_assets 正常补档", walletB.n === 1, `wallet rows=${walletB.n}`);

  await client.query("rollback");
  console.log(`\n结果：${pass} PASS / ${fail} FAIL`);
  process.exitCode = fail > 0 ? 1 : 0;
} catch (e) {
  console.error("REGRESSION ERROR:", e);
  await client.query("rollback").catch(() => {});
  process.exitCode = 1;
} finally {
  await client.end();
}
