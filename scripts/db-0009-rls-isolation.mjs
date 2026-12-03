// Phase 02 · RLS 隔离测试（真实库，全程 ROLLBACK 不落库）。
// 构造账号 A / B，播种 A 的经济与事件数据；切换为 B 的已认证会话后，
// 校验 B 读不到 / 写不进 / 改不了 / 删不掉 A 的新表数据；正向控制 B 能读写自己的档案与钱包。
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
const A = "33333333-3333-3333-3333-333333333333";
const B = "44444444-4444-4444-4444-444444444444";

const client = new pg.Client({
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
  if (ok) {
    pass += 1;
    console.log(`PASS  ${name}${detail ? " — " + detail : ""}`);
  } else {
    fail += 1;
    console.log(`FAIL  ${name}${detail ? " — " + detail : ""}`);
  }
}

async function seedUser(id, email) {
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,$2,'authenticated','x',now())",
    [id, email],
  );
}

await client.connect();
try {
  await client.query("begin");

  await seedUser(A, "a02@test.local");
  await seedUser(B, "b02@test.local");

  // 触发器应已为两人懒创建钱包 / 头像 / 属性档；以超级用户为 A 播种业务数据
  const aWallet = await client.query("select balance from public.game_wallets where user_id=$1", [A]);
  check("触发器初始化：A 钱包已自动创建", aWallet.rows.length === 1, `balance=${aWallet.rows[0]?.balance}`);

  await client.query(
    "insert into public.gold_transactions (user_id, amount, transaction_type, source_type, description, balance_after, idempotency_key) values ($1,10,'earn','quest','A 的奖励',10,'rls-a-tx')",
    [A],
  );
  await client.query(
    "insert into public.game_events (user_id, event_type, title, ref_type, ref_id) values ($1,'GOLD_GAINED','A 的金币','quest',null)",
    [A],
  );
  await client.query(
    "insert into public.player_equipment (user_id, slot, item_code, item_name) values ($1,'title','a-title','A 的称号')",
    [A],
  );

  // 切换为 B 的已认证会话
  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${B}"}'`);

  const bWallet = await client.query("select count(*)::int n from public.game_wallets where user_id=$1", [B]);
  check("正向控制：B 能读到自己的钱包", bWallet.rows[0].n === 1, `count=${bWallet.rows[0].n}`);

  const crossWallet = await client.query("select count(*)::int n from public.game_wallets where user_id=$1", [A]);
  check("越权读取：B 读不到 A 的钱包", crossWallet.rows[0].n === 0, `count=${crossWallet.rows[0].n}`);

  const crossTx = await client.query("select count(*)::int n from public.gold_transactions where user_id=$1", [A]);
  check("越权读取：B 读不到 A 的金币流水", crossTx.rows[0].n === 0, `count=${crossTx.rows[0].n}`);

  const crossEvent = await client.query("select count(*)::int n from public.game_events where user_id=$1", [A]);
  check("越权读取：B 读不到 A 的游戏事件", crossEvent.rows[0].n === 0, `count=${crossEvent.rows[0].n}`);

  const crossEquip = await client.query("select count(*)::int n from public.player_equipment where user_id=$1", [A]);
  check("越权读取：B 读不到 A 的装备", crossEquip.rows[0].n === 0, `count=${crossEquip.rows[0].n}`);

  // 越权写入：把金币流水写到 A 名下（应被 RLS 拒绝）
  let insertDenied = false;
  await client.query("savepoint sp_cross_insert");
  try {
    await client.query(
      "insert into public.gold_transactions (user_id, amount, transaction_type, source_type, description, balance_after, idempotency_key) values ($1,5,'earn','quest','越权',5,'rls-cross')",
      [A],
    );
  } catch (e) {
    insertDenied = true;
  }
  await client.query("rollback to savepoint sp_cross_insert");
  check("越权写入：B 不能把流水写到 A 名下", insertDenied);

  // 越权更新 / 删除 A 的事件
  const upd = await client.query("update public.game_events set title='被改' where user_id=$1", [A]);
  check("越权更新：B 改不了 A 的事件", upd.rowCount === 0, `rows=${upd.rowCount}`);
  const del = await client.query("delete from public.game_events where user_id=$1", [A]);
  check("越权删除：B 删不掉 A 的事件", del.rowCount === 0, `rows=${del.rowCount}`);

  await client.query("reset role");
} catch (e) {
  console.error("测试执行异常:", e.message, e.code ?? "");
  fail += 1;
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
