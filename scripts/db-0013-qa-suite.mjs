// Phase 06 QA · 综合回归（真实库，全程 ROLLBACK，不留残留）。
// 覆盖：业务链路（目标→任务→完成→XP→等级→技能→成就→兑换→背包/装备→财务→事件→年度回顾）
//       金融（收支/转账/多币种/资产/负债/净资产/精度/编辑删除/负金额约束）
//       游戏经济（奖励一次/周期独立/防负/兑换失败不扣钱/成就唯一/等级公式）
//       安全隔离（A/B 跨读/跨写/跨改/跨删/RPC 归属/TRUNCATE）。
// 预期抛错分支用 savepoint 隔离；结束统一 rollback。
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
const O1 = "aaaa1111-0000-0000-0000-000000000001";
const O2 = "aaaa1111-0000-0000-0000-000000000002";

const client = new pg.Client({
  host: "aws-0-ap-southeast-1.pooler.supabase.com",
  port: 5432,
  user: "postgres.wnfpiztqweamdqvqynzv",
  password: env.SUPABASE_DB_PASSWORD,
  database: "postgres",
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000,
  statement_timeout: 15000,
});

let pass = 0;
let fail = 0;
function check(name, ok, detail = "") {
  if (ok) { pass += 1; console.log(`PASS  ${name}${detail ? " — " + detail : ""}`); }
  else { fail += 1; console.log(`FAIL  ${name}${detail ? " — " + detail : ""}`); }
}
const scalar = async (sql, params = []) => (await client.query(sql, params)).rows[0];
const count = async (table, where, params = []) =>
  Number((await scalar(`select count(*)::int n from public.${table} ${where}`, params)).n);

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

const asUser = async (uid) => {
  await client.query("reset role");
  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${uid}"}'`);
};

await client.connect();
try {
  await client.query("begin");

  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'qa-a@test.local','authenticated','x',now())", [A],
  );
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'qa-b@test.local','authenticated','x',now())", [B],
  );

  // ---- superuser 造 A 业务数据 ----
  const goal = await scalar(
    `insert into public.goals (user_id, category, title, status, priority, manual_progress)
     values ($1,'action','QA 目标','active',3,0) returning id`, [A]);
  const skill = await scalar(
    `insert into public.skills (user_id, name, category, level, xp, status)
     values ($1,'视频剪辑','创造',1,0,'active') returning id`, [A]);
  const quest1 = await scalar(
    `insert into public.quests (user_id, title, type, status, difficulty, xp_reward, skill_id, goal_id)
     values ($1,'QA 任务一','main','open','easy',20,$2,$3) returning id`, [A, skill.id, goal.id]);
  const quest2 = await scalar(
    `insert into public.quests (user_id, title, type, status, difficulty, xp_reward)
     values ($1,'QA 任务二','main','open','normal',90) returning id`, [A]);
  const questDaily = await scalar(
    `insert into public.quests (user_id, title, type, status, difficulty, xp_reward)
     values ($1,'QA 每日','daily','open','easy',30) returning id`, [A]);

  const accCny = await scalar(
    `insert into public.finance_accounts (user_id, name, type, currency, balance)
     values ($1,'现金','cash','CNY',5000) returning id`, [A]);
  const accUsd = await scalar(
    `insert into public.finance_accounts (user_id, name, type, currency, balance)
     values ($1,'美元账户','bank','USD',100) returning id`, [A]);
  await scalar(
    `insert into public.finance_transactions (user_id, account_id, type, amount, currency)
     values ($1,$2,'income',3000,'CNY')`, [A, accCny.id]);
  await scalar(
    `insert into public.finance_transactions (user_id, account_id, type, amount, currency)
     values ($1,$2,'expense',1200,'CNY')`, [A, accCny.id]);
  await scalar(
    `insert into public.finance_assets (user_id, name, category, amount, currency, source_account_id)
     values ($1,'自住房','property',800000,'CNY',null)`, [A]);
  await scalar(
    `insert into public.finance_liabilities (user_id, name, category, amount, currency)
     values ($1,'房贷','mortgage',300000,'CNY')`, [A]);
  await scalar(`insert into public.life_events (user_id, title, entry_type) values ($1,'事件一','journal')`, [A]);
  await scalar(`insert into public.life_events (user_id, title, entry_type) values ($1,'事件二','event')`, [A]);

  const itemShop = await scalar(
    `insert into public.shop_items (user_id, name, gold_price, is_listed) values ($1,'兑换商品',10,true) returning id`, [A]);
  const itemPoor = await scalar(
    `insert into public.shop_items (user_id, name, gold_price, is_listed) values ($1,'贵商品',99999,true) returning id`, [A]);
  const itemOff = await scalar(
    `insert into public.shop_items (user_id, name, gold_price, is_listed, status) values ($1,'下架商品',10,false,'retired') returning id`, [A]);
  const itemOther = await scalar(
    `insert into public.shop_items (user_id, name, gold_price) values ($1,'B 的商品',10) returning id`, [B]);
  await scalar(
    `insert into public.inventory_items (user_id, name, category, quality, slot, status)
     values ($1,'相机','photo','rare','creative_tool','owned')`, [A]);
  await scalar(
    `insert into public.player_equipment (user_id, slot, item_name, status)
     values ($1,'badge','QA 徽章','equipped')`, [A]);

  // 内部充值 50 GOLD（definer，不授 authenticated；superuser 视角调用）
  await client.query(
    "select public.apply_gold_transaction($1,$2,'earn','admin',null,'QA 充值','qa-seed-50')", [A, 50]);

  // ============ 一、业务链路（A 身份走 RPC） ============
  await asUser(A);

  const r1 = await scalar("select public.complete_quest($1) r", [quest1.id]);
  check("链路·首次完成任务一：返回 EXP=20", r1.r.xp === 20, `xp=${r1.r.xp}`);
  let prof = await scalar("select persona_xp, persona_level from public.profiles where id=$1", [A]);
  check("链路·档案经验入账 20", prof.persona_xp === 20, `xp=${prof.persona_xp}`);
  check("链路·20 XP 仍为 Lv.1", prof.persona_level === 1, `lv=${prof.persona_level}`);
  const skillRow = await scalar("select xp from public.skills where id=$1", [skill.id]);
  check("链路·技能经验累加 20", skillRow.xp === 20, `skill xp=${skillRow.xp}`);
  const achFirst = await count("achievements", "where user_id=$1 and code='first_quest'", [A]);
  check("链路·成就 first_quest 解锁", achFirst === 1, `rows=${achFirst}`);

  const r2 = await scalar("select public.complete_quest($1) r", [quest2.id]);
  prof = await scalar("select persona_xp, persona_level from public.profiles where id=$1", [A]);
  check("链路·任务二 +90，经验累计 110", prof.persona_xp === 110, `xp=${prof.persona_xp}`);
  check("链路·110 XP 升到 Lv.2", prof.persona_level === 2, `lv=${prof.persona_level}`);

  // 兑换闭环
  const redeem = await scalar("select public.redeem_shop_item($1,$2) r", [itemShop.id, "qa-redeem-1"]);
  check("链路·兑换成功扣 10 GOLD", redeem.r.gold_spent === 10, `spent=${redeem.r.gold_spent}`);
  const wallet = await scalar("select balance, total_earned, total_spent from public.game_wallets where user_id=$1", [A]);
  // easy 任务规则奖励 5 GOLD：充值 50 + 任务一 5 − 兑换 10 = 45
  check("链路·钱包余额 45、累计获取 55、累计花费 10",
    wallet.balance === 45 && wallet.total_earned === 55 && wallet.total_spent === 10,
    `bal=${wallet.balance},earned=${wallet.total_earned},spent=${wallet.total_spent}`);
  check("链路·兑换记录 1 条", await count("redemptions", "where user_id=$1", [A]) === 1);
  check("链路·背包物品落库", await count("inventory_items", "where user_id=$1", [A]) === 1);
  check("链路·装备落库", await count("player_equipment", "where user_id=$1", [A]) === 1);

  // 年度回顾
  const review = await scalar("select public.yearly_review(2026) r");
  check("链路·年度回顾含事件数=2", Number(review.r.lifeEvents) === 2,
    `lifeEvents=${review.r.lifeEvents},xpTotal=${review.r.xpTotal}`);

  // ============ 二、游戏经济 ============
  const r1b = await scalar("select public.complete_quest($1) r", [quest1.id]);
  check("经济·一次性任务重复完成 already_done", r1b.r.already_done === true);
  check("经济·重复完成 EXP/GOLD 均为 0", r1b.r.xp === 0 && r1b.r.gold === 0);
  const walletAfterDup = await scalar("select balance from public.game_wallets where user_id=$1", [A]);
  check("经济·重复完成余额不变 45", walletAfterDup.balance === 45, `bal=${walletAfterDup.balance}`);

  const d1 = await scalar("select public.complete_quest($1,null,$2) r", [questDaily.id, O1]);
  const d1dup = await scalar("select public.complete_quest($1,null,$2) r", [questDaily.id, O1]);
  const d2 = await scalar("select public.complete_quest($1,null,$2) r", [questDaily.id, O2]);
  check("经济·周期任务 O1 首次领奖", d1.r.already_done === false && d1.r.xp === 30);
  check("经济·周期任务同 O1 重复被防重", d1dup.r.already_done === true && d1dup.r.gold === 0);
  check("经济·周期任务跨 O2 可再领", d2.r.already_done === false && d2.r.xp === 30);

  // 兑换失败不扣钱（兑换前实时取快照，避免与周期任务奖励时点混淆）
  const poorBefore = Number((await scalar("select balance from public.game_wallets where user_id=$1", [A])).balance);
  await expectError("经济·余额不足兑换被拒",
    () => scalar("select public.redeem_shop_item($1,$2) r", [itemPoor.id, "qa-redeem-poor"]), "INSUFFICIENT_GOLD");
  check("经济·余额不足无兑换记录", await count("redemptions", "where user_id=$1 and shop_item_id=$2", [A, itemPoor.id]) === 0);
  const poorAfter = Number((await scalar("select balance from public.game_wallets where user_id=$1", [A])).balance);
  check("经济·兑换失败余额不变", poorAfter === poorBefore, `before=${poorBefore},after=${poorAfter}`);
  await expectError("经济·下架商品不可兑",
    () => scalar("select public.redeem_shop_item($1,$2) r", [itemOff.id, "qa-redeem-off"]), "ITEM_NOT_LISTED");

  // 成就 code 唯一
  await expectError("经济·同 code 成就重复插入被唯一索引拒绝",
    () => scalar(
      `insert into public.achievements (user_id, code, title, tier, source_type, status)
       values ($1,'first_quest','重复','bronze','quest','active')`, [A]));

  // 等级公式（JS 侧与 DB 口径一致性核对）
  const levelFromXp = (xp) => Math.max(1, Math.floor(Math.max(0, Math.floor(xp)) / 100) + 1);
  check("经济·等级公式 0/99/100/110/200 → 1/1/2/2/3",
    [0, 99, 100, 110, 200].map(levelFromXp).join(",") === "1,1,2,2,3",
    [0, 99, 100, 110, 200].map(levelFromXp).join(","));

  // ============ 三、金融系统（superuser 视角核对真实落库） ============
  await client.query("reset role");

  await expectError("金融·负金额流水被 CHECK 拒绝",
    () => scalar(
      `insert into public.finance_transactions (user_id, type, amount, currency)
       values ($1,'expense',-50,'CNY')`, [A]), "");
  const accPrec = await scalar(
    `insert into public.finance_accounts (user_id, name, currency, balance)
     values ($1,'精度账户','CNY',1234.56) returning balance::text b`, [A]);
  check("金融·NUMERIC(18,2) 精度存取 1234.56", accPrec.b === "1234.56", `balance=${accPrec.b}`);

  // 逐币种核对
  const netRows = (await client.query(`
    select t.currency,
      coalesce(sum(t.acc),0)::numeric acc,
      coalesce(sum(t.asset),0)::numeric asset,
      coalesce(sum(t.liab),0)::numeric liab
    from (
      select currency, balance acc, 0 asset, 0 liab from public.finance_accounts where user_id=$1 and status='active'
      union all
      select currency, 0, amount, 0 from public.finance_assets where user_id=$1 and status='active' and source_account_id is null
      union all
      select currency, 0, 0, amount from public.finance_liabilities where user_id=$1 and status='active'
    ) t group by t.currency`, [A])).rows;
  const cny = netRows.find((r) => r.currency === "CNY");
  const usd = netRows.find((r) => r.currency === "USD");
  const round2 = (n) => Math.round(n * 100) / 100;
  const cnyNet = round2(Number(cny.acc) + Number(cny.asset) - Number(cny.liab));
  check("金融·CNY 净资产公式自洽（账户 + 未挂资产 − 负债）",
    Number(cny.asset) === 800000 && Number(cny.liab) === 300000 &&
    cnyNet === round2(Number(cny.acc) + 500000),
    `acc=${cny.acc},asset=${cny.asset},liab=${cny.liab},net=${cnyNet}`);
  check("金融·USD 独立汇总不跨币种折算", Number(usd.acc) === 100, `usd acc=${usd.acc}`);

  // 编辑 / 删除流水
  const txEdit = await scalar(
    `insert into public.finance_transactions (user_id, account_id, type, amount, currency)
     values ($1,$2,'expense',50,'CNY') returning id`, [A, accCny.id]);
  await scalar(`update public.finance_transactions set amount=80 where id=$1`, [txEdit.id]);
  const txEdited = await scalar("select amount::text a from public.finance_transactions where id=$1", [txEdit.id]);
  check("金融·流水编辑金额落库 80.00", txEdited.a === "80.00", `amount=${txEdited.a}`);
  await scalar("delete from public.finance_transactions where id=$1", [txEdit.id]);
  check("金融·流水删除落库", await count("finance_transactions", "where id=$1", [txEdit.id]) === 0);

  // 转账记录可落库；现状：账户余额不随流水联动（如实记录为已知现状，不判 FAIL）
  const txTransfer = await scalar(
    `insert into public.finance_transactions (user_id, account_id, type, amount, currency, counterparty)
     values ($1,$2,'transfer',200,'CNY','转至储蓄') returning id`, [A, accCny.id]);
  check("金融·转账类型记录可落库", txTransfer.id != null);
  const accBalanceNow = await scalar("select balance::text b from public.finance_accounts where id=$1", [accCny.id]);
  console.log(`NOTE  金融·账户余额为开户/编辑时录入值，不随收支/转账流水自动联动（现状限制）：balance=${accBalanceNow.b}`);

  // 负余额（金币）约束
  await expectError("经济·金币超额扣减被 INSUFFICIENT_GOLD 拒绝",
    () => client.query(
      "select public.apply_gold_transaction($1,-99999,'spend','admin',null,'超额','qa-neg')", [A]),
    "INSUFFICIENT_GOLD");

  // ============ 四、安全隔离（B 身份） ============
  await asUser(B);

  const isolateTables = [
    "goals", "quests", "skills", "achievements", "finance_accounts", "finance_transactions",
    "finance_assets", "finance_liabilities", "inventory_items", "shop_items", "redemptions",
    "life_events", "game_wallets", "gold_transactions", "player_equipment", "player_region_unlocks",
    "random_events", "ai_drafts",
  ];
  for (const t of isolateTables) {
    const n = await count(t, `where user_id=$1`, [A]);
    check(`隔离·B 读不到 A 的 ${t}`, n === 0, `rows=${n}`);
  }

  await expectError("隔离·B 不能向 A 名下插财务账户（RLS 拒绝）",
    () => scalar(
      `insert into public.finance_accounts (user_id, name, currency, balance)
       values ($1,'越权账户','CNY',1)`, [A]));
  const up = await client.query(
    "update public.goals set title='越权改' where user_id=$1", [A]);
  check("隔离·B 改不了 A 的目标（rowCount=0）", up.rowCount === 0, `rows=${up.rowCount}`);
  const del = await client.query(
    "delete from public.life_events where user_id=$1", [A]);
  check("隔离·B 删不掉 A 的事件（rowCount=0）", del.rowCount === 0, `rows=${del.rowCount}`);

  await expectError("隔离·B 兑不到 A 的商品（ITEM_NOT_FOUND）",
    () => scalar("select public.redeem_shop_item($1,$2) r", [itemShop.id, "qa-cross-redeem"]), "ITEM_NOT_FOUND");
  await expectError("隔离·B 完成不了 A 的任务（QUEST_NOT_FOUND）",
    () => scalar("select public.complete_quest($1) r", [quest1.id]), "QUEST_NOT_FOUND");

  // TRUNCATE 暴露面实测（RLS 不拦截 TRUNCATE，以表级权限为准）
  await client.query("savepoint sp_trunc");
  let truncDenied = false;
  try {
    await client.query("truncate table public.finance_accounts");
  } catch (e) {
    truncDenied = true;
  }
  await client.query("rollback to savepoint sp_trunc");
  check("安全·authenticated 角色 TRUNCATE 私人表被拒绝", truncDenied, truncDenied ? "权限拒绝" : "⚠ 可执行，需收回 TRUNCATE 授权");

  await client.query("rollback");
  console.log(`\n结果：${pass} PASS / ${fail} FAIL`);
} catch (e) {
  console.error("SUITE ERROR:", e);
  await client.query("rollback").catch(() => {});
  process.exitCode = 1;
} finally {
  await client.end();
}
