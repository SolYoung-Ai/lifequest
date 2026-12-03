// Phase 02 · 任务完成奖励闭环 / 重复领奖 / 周期任务防重（真实库，全程 ROLLBACK）。
// 链路：创建玩家 → 创建任务 → 完成任务 → EXP 入账 → GOLD 入账 → 等级更新 → 事件日志；
// 重复完成不重复发奖；重复任务按 occurrence_id 区分周期，同周期防重、跨周期可再领。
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
const A = "55555555-5555-5555-5555-555555555555";
const O1 = "aaaa1111-0000-0000-0000-000000000001";
const O2 = "aaaa1111-0000-0000-0000-000000000002";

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

await client.connect();
try {
  await client.query("begin");

  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'a03@test.local','authenticated','x',now())",
    [A],
  );
  // 超级用户配置奖励规则：easy 任务 GOLD 10（测试口径，非生产经济数值）
  await client.query("update public.reward_rules set gold_reward=10 where source_key='easy'");

  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${A}"}'`);

  // 技能 + 主线任务
  const skill = await scalar("insert into public.skills (user_id, name) values ($1,'耐力') returning id", [A]);
  const q1 = await scalar(
    "insert into public.quests (user_id, title, type, difficulty, xp_reward, skill_id) values ($1,'晨跑','side','easy',20,$2) returning id",
    [A, skill.id],
  );

  const r1 = (await client.query("select * from public.complete_quest($1, null, null)", [q1.id])).rows[0].complete_quest;
  check("首次完成：返回 EXP=20", r1.xp === 20, `xp=${r1.xp}`);
  check("首次完成：返回 GOLD=10", r1.gold === 10, `gold=${r1.gold}`);
  check("首次完成：未升级", r1.leveled_up === false && r1.level === 1, `level=${r1.level}`);

  const prof = await scalar("select persona_xp, persona_level from public.profiles where id=$1", [A]);
  check("档案经验入账 20", prof.persona_xp === 20, `xp=${prof.persona_xp}`);
  const wallet = await scalar("select balance, total_earned from public.game_wallets where user_id=$1", [A]);
  check("钱包余额 10、累计获取 10", wallet.balance === 10 && wallet.total_earned === 10, `balance=${wallet.balance}`);
  const txCount = (await client.query("select count(*)::int n from public.gold_transactions where user_id=$1", [A])).rows[0].n;
  check("金币流水 1 条", txCount === 1, `count=${txCount}`);
  const events = await client.query("select event_type, count(*)::int n from public.game_events where user_id=$1 group by event_type", [A]);
  const ev = Object.fromEntries(events.rows.map((r) => [r.event_type, r.n]));
  check("事件：任务完成 1", ev.TASK_COMPLETED === 1, `TASK_COMPLETED=${ev.TASK_COMPLETED}`);
  check("事件：经验获取 1", ev.XP_GAINED === 1, `XP_GAINED=${ev.XP_GAINED}`);
  check("事件：金币获取 1", ev.GOLD_GAINED === 1, `GOLD_GAINED=${ev.GOLD_GAINED}`);
  const skillRow = await scalar("select xp from public.skills where id=$1", [skill.id]);
  check("技能经验累加 20", skillRow.xp === 20, `skill xp=${skillRow.xp}`);
  const recCount = (await client.query("select count(*)::int n from public.skill_records where skill_id=$1 and change_type='gain'", [skill.id])).rows[0].n;
  check("技能成长记录 1 条", recCount === 1, `count=${recCount}`);

  // 重复完成：不得重复发奖
  const r1b = (await client.query("select * from public.complete_quest($1, null, null)", [q1.id])).rows[0].complete_quest;
  check("重复完成：返回 already_done", r1b.already_done === true, `already_done=${r1b.already_done}`);
  check("重复完成：EXP/GOLD 均为 0", r1b.xp === 0 && r1b.gold === 0, `xp=${r1b.xp},gold=${r1b.gold}`);
  const walletB = await scalar("select balance from public.game_wallets where user_id=$1", [A]);
  const txCountB = (await client.query("select count(*)::int n from public.gold_transactions where user_id=$1", [A])).rows[0].n;
  check("重复完成：余额不变、流水不增", walletB.balance === 10 && txCountB === 1, `balance=${walletB.balance},tx=${txCountB}`);

  // 周期日常任务：同 occurrence 防重，跨 occurrence 可再领
  const q2 = await scalar(
    "insert into public.quests (user_id, title, type, difficulty, xp_reward) values ($1,'每日复盘','daily','easy',30) returning id",
    [A],
  );
  const r2a = (await client.query("select * from public.complete_quest($1, null, $2)", [q2.id, O1])).rows[0].complete_quest;
  check("周期任务 · 周期 O1 首次完成", r2a.already_done === false && r2a.xp === 30, `xp=${r2a.xp}`);
  const r2aDup = (await client.query("select * from public.complete_quest($1, null, $2)", [q2.id, O1])).rows[0].complete_quest;
  check("周期任务 · 同 O1 重复提交被防重", r2aDup.already_done === true && r2aDup.gold === 0, `already_done=${r2aDup.already_done}`);
  const r2b = (await client.query("select * from public.complete_quest($1, null, $2)", [q2.id, O2])).rows[0].complete_quest;
  check("周期任务 · 跨周期 O2 可再领一次", r2b.already_done === false && r2b.xp === 30, `xp=${r2b.xp}`);

  const prof2 = await scalar("select persona_xp from public.profiles where id=$1", [A]);
  check("经验累计 80（20+30+30）", prof2.persona_xp === 80, `xp=${prof2.persona_xp}`);

  // 跨级任务：+100 → 累计 180，应升到 Lv.2 并写 LEVEL_UP 事件
  const q3 = await scalar(
    "insert into public.quests (user_id, title, type, difficulty, xp_reward) values ($1,'阶段冲刺','boss','easy',100) returning id",
    [A],
  );
  const r3 = (await client.query("select * from public.complete_quest($1, null, null)", [q3.id])).rows[0].complete_quest;
  check("跨级任务：升到 Lv.2", r3.level === 2 && r3.leveled_up === true, `level=${r3.level}`);
  const prof3 = await scalar("select persona_xp, persona_level from public.profiles where id=$1", [A]);
  check("档案经验累计 180、等级 2", prof3.persona_xp === 180 && prof3.persona_level === 2, `xp=${prof3.persona_xp},lv=${prof3.persona_level}`);
  const levelUp = (await client.query("select count(*)::int n from public.game_events where user_id=$1 and event_type='LEVEL_UP'", [A])).rows[0].n;
  check("事件：升级记录 1 条", levelUp === 1, `LEVEL_UP=${levelUp}`);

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
