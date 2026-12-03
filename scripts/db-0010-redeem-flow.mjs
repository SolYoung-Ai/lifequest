// Phase 03 · 商店兑换闭环 / 事务与幂等 / RLS 隔离（真实库，全程 ROLLBACK）。
// 链路：归属 → 上架 → 解锁条件 → 次数 → 余额 校验 → 兑换记录 → 扣 GOLD → 金币流水 → 事件。
// 预期抛错分支用 savepoint 隔离，避免 25P02 中止整个事务。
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
const A = "66666666-6666-6666-6666-666666666666";
const B = "66666666-6666-6666-6666-66666666666b";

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
  if (ok) { pass += 1; console.log(`PASS  ${name}${detail ? " — " + detail : ""}`); }
  else { fail += 1; console.log(`FAIL  ${name}${detail ? " — " + detail : ""}`); }
}
const scalar = async (sql, params = []) => (await client.query(sql, params)).rows[0];

// 预期抛错分支：savepoint 包裹，回滚到 savepoint 后继续事务
async function expectError(label, fn, expectCode) {
  await client.query("savepoint sp");
  try {
    await fn();
    check(label, false, "未按预期抛错");
  } catch (e) {
    const ok = !expectCode || e.message.includes(expectCode);
    check(label, ok, `${e.message} (${e.code ?? "?"})`);
  }
  await client.query("rollback to savepoint sp");
}

await client.connect();
try {
  await client.query("begin");

  // 两位玩家（触发器建档）
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'a03x@test.local','authenticated','x',now())",
    [A],
  );
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'b03x@test.local','authenticated','x',now())",
    [B],
  );

  // 直连以内部记账给 A 充 100 GOLD（apply_gold_transaction 不授予 authenticated）
  await client.query("select public.apply_gold_transaction($1, $2, 'earn', 'admin', null, '测试充值', 'seed-a-100')", [A, 100]);

  // B 名下商品（归属校验）：superuser 落库，切身份后 A 不可见、不可兑
  const itemOther = await scalar(
    "insert into public.shop_items (user_id, name, gold_price) values ($1,'B 的物品',10) returning id",
    [B],
  );

  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${A}"}'`);

  // ---- 造商品（A 名下） ----
  const mk = (fields) => scalar(
    `insert into public.shop_items (user_id, name, gold_price, is_listed, redeem_limit, unlock_condition)
     values ($1,$2,$3,$4,$5,$6) returning id`,
    [A, fields.name, fields.price, fields.listed ?? true, fields.limit ?? null, fields.condition ?? null],
  );

  const itemOpen = await mk({ name: "咖啡", price: 20 });           // 不限次
  const itemOnce = await mk({ name: "书籍", price: 50, limit: 1 }); // 限兑 1 次
  const itemOff = await mk({ name: "下架商品", price: 10, listed: false });
  const itemLocked = await mk({ name: "旅行", price: 10, condition: { required_level: 5 } });
  const itemPoor = await mk({ name: "相机", price: 999 });

  // 1. 首次兑换成功
  const r1 = (await client.query("select * from public.redeem_shop_item($1, $2)", [itemOpen.id, "key-open-1"])).rows[0].redeem_shop_item;
  check("首次兑换成功", r1.ok === true && r1.gold_spent === 20, `spent=${r1.gold_spent},bal=${r1.gold_balance}`);
  check("兑换后余额 80", r1.gold_balance === 80, `balance=${r1.gold_balance}`);

  const wallet1 = await scalar("select balance from public.game_wallets where user_id=$1", [A]);
  check("钱包余额落库 80", wallet1.balance === 80, `balance=${wallet1.balance}`);
  const tx1 = (await client.query("select count(*)::int n from public.gold_transactions where user_id=$1 and transaction_type='spend'", [A])).rows[0].n;
  check("金币支出流水 1 条", tx1 === 1, `tx=${tx1}`);
  const ev1 = (await client.query("select count(*)::int n from public.game_events where user_id=$1 and event_type='ITEM_REDEEMED'", [A])).rows[0].n;
  check("兑换事件 1 条", ev1 === 1, `events=${ev1}`);
  const red1 = (await client.query("select count(*)::int n from public.redemptions where user_id=$1 and shop_item_id=$2", [A, itemOpen.id])).rows[0].n;
  check("兑换记录 1 条", red1 === 1, `redemptions=${red1}`);

  // 2. 幂等：同 key 重复提交 → already_redeemed，不重复扣款
  const r1b = (await client.query("select * from public.redeem_shop_item($1, $2)", [itemOpen.id, "key-open-1"])).rows[0].redeem_shop_item;
  check("同幂等键重复兑换被拦截", r1b.already_redeemed === true, `already=${r1b.already_redeemed}`);
  const wallet1b = await scalar("select balance from public.game_wallets where user_id=$1", [A]);
  const tx1b = (await client.query("select count(*)::int n from public.gold_transactions where user_id=$1 and transaction_type='spend'", [A])).rows[0].n;
  check("幂等后余额/流水不变", wallet1b.balance === 80 && tx1b === 1, `bal=${wallet1b.balance},tx=${tx1b}`);

  // 3. 不限次商品：换 key 可再兑
  const r1c = (await client.query("select * from public.redeem_shop_item($1, $2)", [itemOpen.id, "key-open-2"])).rows[0].redeem_shop_item;
  check("不限次商品可第二次兑换", r1c.ok === true && r1c.gold_balance === 60, `bal=${r1c.gold_balance}`);

  // 4. 限兑 1 次：首次成功
  const r2 = (await client.query("select * from public.redeem_shop_item($1, $2)", [itemOnce.id, "key-once-1"])).rows[0].redeem_shop_item;
  check("限次商品首次兑换成功", r2.ok === true && r2.gold_balance === 10, `bal=${r2.gold_balance}`);
  // 5. 第二次超限
  await expectError("限次商品第二次被拒 LIMIT_REACHED", async () => {
    await client.query("select * from public.redeem_shop_item($1, $2)", [itemOnce.id, "key-once-2"]);
  }, "LIMIT_REACHED");
  const wallet2 = await scalar("select balance from public.game_wallets where user_id=$1", [A]);
  check("超限后余额不变 10", wallet2.balance === 10, `bal=${wallet2.balance}`);

  // 6. 余额不足：失败且不产生扣款/记录
  await expectError("余额不足被拒 INSUFFICIENT_GOLD", async () => {
    await client.query("select * from public.redeem_shop_item($1, $2)", [itemPoor.id, "key-poor"]);
  }, "INSUFFICIENT_GOLD");
  const redPoor = (await client.query("select count(*)::int n from public.redemptions where shop_item_id=$1", [itemPoor.id])).rows[0].n;
  check("余额不足无兑换记录", redPoor === 0, `redemptions=${redPoor}`);

  // 7. 未上架
  await expectError("未上架商品被拒 ITEM_NOT_LISTED", async () => {
    await client.query("select * from public.redeem_shop_item($1, $2)", [itemOff.id, "key-off"]);
  }, "ITEM_NOT_LISTED");

  // 8. 解锁条件不满足（等级 1 < 5）
  await expectError("等级不足被拒 CONDITION_NOT_MET", async () => {
    await client.query("select * from public.redeem_shop_item($1, $2)", [itemLocked.id, "key-locked"]);
  }, "CONDITION_NOT_MET");

  // 9. 归属他人
  await expectError("他人商品被拒 ITEM_NOT_FOUND", async () => {
    await client.query("select * from public.redeem_shop_item($1, $2)", [itemOther.id, "key-other"]);
  }, "ITEM_NOT_FOUND");

  // 10. 汇总：余额 10；spend 流水 3（20+20+50）；兑换记录 3
  const walletF = await scalar("select balance from public.game_wallets where user_id=$1", [A]);
  check("最终余额 10", walletF.balance === 10, `bal=${walletF.balance}`);
  const txF = (await client.query("select count(*)::int n from public.gold_transactions where user_id=$1 and transaction_type='spend'", [A])).rows[0].n;
  check("最终支出流水 3 条", txF === 3, `tx=${txF}`);

  // ---- RLS 隔离：A 看不到 B 的私人数据 ----
  await client.query("reset role");
  // B 写一条财务账户与物品（以 superuser 落库）
  await client.query("insert into public.finance_accounts (user_id, name, type, balance, currency) values ($1,'B 工资卡','bank',5000,'CNY')", [B]);
  await client.query("insert into public.inventory_items (user_id, name, category, quality) values ($1,'B 的相机','photo','rare')", [B]);
  await client.query("insert into public.subscriptions (user_id, service_name, category, start_date, period) values ($1,'Claude','claude',now(),'monthly')", [B]);

  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${A}"}'`);
  const accB = (await client.query("select count(*)::int n from public.finance_accounts where user_id=$1", [B])).rows[0].n;
  check("RLS：A 读不到 B 的财务账户", accB === 0, `visible=${accB}`);
  const invB = (await client.query("select count(*)::int n from public.inventory_items where user_id=$1", [B])).rows[0].n;
  check("RLS：A 读不到 B 的物品", invB === 0, `visible=${invB}`);
  const subB = (await client.query("select count(*)::int n from public.subscriptions where user_id=$1", [B])).rows[0].n;
  check("RLS：A 读不到 B 的订阅", subB === 0, `visible=${subB}`);

  // owner_insert 校验：A 不能把记录挂到 B 名下
  await expectError("RLS：A 不能插入 B 名下账户", async () => {
    await client.query("insert into public.finance_accounts (user_id, name, type) values ($1,'越权账户','cash')", [B]);
  });

  // 财务金额类型：NUMERIC(18,2) 存取精度
  await client.query("insert into public.finance_accounts (user_id, name, type, balance, currency) values ($1,'A 现金','cash',1234.56,'CNY')", [A]);
  const accA = await scalar("select balance::text b from public.finance_accounts where user_id=$1 and name='A 现金'", [A]);
  check("财务金额按 NUMERIC 存取（1234.56）", accA.b === "1234.56", `balance=${accA.b}`);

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
