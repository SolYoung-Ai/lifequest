// Phase 02 · 约束与重复提交测试（真实库）。
// 覆盖：负余额约束、幂等防重、重复提交只生效一次、跨账号归属拒绝与无残留。
// 说明：Supabase transaction pooler 下跨连接行锁压测不稳定，本轮以串行重复提交
//       验收防重；并发安全由 DDL 层 for update 行锁 + 幂等唯一键 + 完成实例唯一索引保障。
// 测试账号测完级联删除；每个可能失败的步骤用 savepoint 隔离，避免中止整个事务。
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
const U = "66666666-6666-6666-6666-666666666666";
const V = "77777777-7777-7777-7777-777777777777";

const mk = () =>
  new pg.Client({
    host: "aws-0-ap-southeast-1.pooler.supabase.com",
    port: 5432,
    user: "postgres.wnfpiztqweamdqvqynzv",
    password: env.SUPABASE_DB_PASSWORD,
    database: "postgres",
    ssl: { rejectUnauthorized: false },
  });

let pass = 0;
let fail = 0;
function check(name, ok, detail = "") {
  if (ok) { pass += 1; console.log(`PASS  ${name}${detail ? " — " + detail : ""}`); }
  else { fail += 1; console.log(`FAIL  ${name}${detail ? " — " + detail : ""}`); }
}

const main = mk();
await main.connect();
await main.query("begin");

// 在 savepoint 中执行可能抛错的步骤；返回 { ok, message }
async function guarded(fn) {
  await main.query("savepoint sp_step");
  try {
    await fn();
    await main.query("release savepoint sp_step");
    return { ok: true };
  } catch (e) {
    await main.query("rollback to savepoint sp_step");
    return { ok: false, message: e.message, code: e.code };
  }
}

try {
  await main.query("delete from auth.users where id in ($1,$2)", [U, V]);
  await main.query("insert into auth.users (id,email,aud,encrypted_password,email_confirmed_at) values ($1,'u04@test.local','authenticated','x',now())", [U]);
  await main.query("insert into auth.users (id,email,aud,encrypted_password,email_confirmed_at) values ($1,'v04@test.local','authenticated','x',now())", [V]);
  await main.query("update public.reward_rules set gold_reward=5 where source_key='easy'");
  const q = (await main.query(
    "insert into public.quests (user_id,title,type,difficulty,xp_reward) values ($1,'重复提交任务','side','easy',10) returning id",
    [U],
  )).rows[0];

  // ── 1. 负余额约束 ──────────────────────────────────────────────────────
  const rNegWallet = await guarded(() =>
    main.query("update public.game_wallets set balance=-1 where user_id=$1", [U]));
  check("负余额：钱包 CHECK 拒绝 -1", !rNegWallet.ok);

  const rSpend = await guarded(() =>
    main.query("select * from public.apply_gold_transaction($1,-100,'spend','shop',null,'超额扣减','neg-spend')", [U]));
  check("负余额：超额扣减被拒绝并回滚", !rSpend.ok && rSpend.message === "INSUFFICIENT_GOLD", rSpend.message ?? "");

  const rNegTx = await guarded(() =>
    main.query(
      "insert into public.gold_transactions (user_id,amount,transaction_type,source_type,balance_after,idempotency_key) values ($1,-5,'spend','shop',-5,'neg-tx')",
      [U],
    ));
  check("负余额：流水负余额快照被 CHECK 拒绝", !rNegTx.ok);

  // ── 2. 金币流水幂等防重 ────────────────────────────────────────────────
  await main.query("select * from public.apply_gold_transaction($1,7,'earn','quest',null,'幂等入账','idem-1')", [U]);
  const idem2 = (await main.query(
    "select * from public.apply_gold_transaction($1,7,'earn','quest',null,'幂等入账','idem-1')",
    [U],
  )).rows[0];
  const idemTx = (await main.query("select count(*)::int n from public.gold_transactions where user_id=$1 and idempotency_key='idem-1'", [U])).rows[0].n;
  const walletIdem = (await main.query("select balance from public.game_wallets where user_id=$1", [U])).rows[0];
  check("幂等：重复键返回已有流水", idem2.amount === 7, `amount=${idem2.amount}`);
  check("幂等：流水只记一条、余额只加一次", idemTx === 1 && walletIdem.balance === 7, `tx=${idemTx},balance=${walletIdem.balance}`);

  // ── 3. 重复提交任务：只生效一次（串行两次 RPC）──────────────────────────
  await main.query("set local role authenticated");
  await main.query(`set local request.jwt.claims = '{"sub":"${U}"}'`);
  const r1 = (await main.query("select * from public.complete_quest($1,null,null)", [q.id])).rows[0].complete_quest;
  const r2 = (await main.query("select * from public.complete_quest($1,null,null)", [q.id])).rows[0].complete_quest;
  check("重复提交：首次生效、二次判重", r1.already_done === false && r2.already_done === true, `first=${r1.already_done},second=${r2.already_done}`);

  const walletFinal = (await main.query("select balance, total_earned from public.game_wallets where user_id=$1", [U])).rows[0];
  const txFinal = (await main.query("select count(*)::int n from public.gold_transactions where user_id=$1 and source_id=$2", [U, q.id])).rows[0].n;
  const prof = (await main.query("select persona_xp from public.profiles where id=$1", [U])).rows[0];
  check("重复提交：金币只发放一次（幂等 7 + 任务 5 = 12）", walletFinal.balance === 12, `balance=${walletFinal.balance}`);
  check("重复提交：任务金币流水仅一条", txFinal === 1, `tx=${txFinal}`);
  check("重复提交：经验只加一次（10）", prof.persona_xp === 10, `xp=${prof.persona_xp}`);
  await main.query("reset role");

  // ── 4. 跨账号归属拒绝：V 不能完成 U 的任务，且无残留 ─────────────────────
  const v = mk();
  await v.connect();
  await v.query("begin");
  await v.query("set local role authenticated");
  await v.query(`set local request.jwt.claims = '{"sub":"${V}"}'`);
  let notFound = false;
  try {
    await v.query("select * from public.complete_quest($1,null,null)", [q.id]);
  } catch (e) { notFound = e.message === "QUEST_NOT_FOUND"; }
  await v.query("rollback");
  await v.end();
  check("归属：跨账号完成任务被拒绝（QUEST_NOT_FOUND）", notFound);

  const uQuest = (await main.query("select status from public.quests where id=$1", [q.id])).rows[0];
  const uWallet = (await main.query("select balance from public.game_wallets where user_id=$1", [U])).rows[0];
  check("归属：拒绝后 U 的任务/余额无残留变化", uQuest.status === "done" && uWallet.balance === 12, `status=${uQuest.status},balance=${uWallet.balance}`);
} catch (e) {
  console.error("测试执行异常:", e.message, e.code ?? "");
  fail += 1;
} finally {
  await main.query("rollback").catch(() => {});
  await main.query("delete from auth.users where id in ($1,$2)", [U, V]).catch(() => {});
  await main.end();
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
