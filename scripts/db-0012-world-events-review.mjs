// Phase 05 · World Map 解锁 / 随机事件追溯 / AI 草稿确认流 / 年度回顾（真实库，全程 ROLLBACK）。
// 覆盖：空库门槛、真实数据驱动解锁、RLS 隔离、事件关闭/领奖/防重/追溯、
//       AI 草稿确认入库与拒绝不落表、年度统计口径（缺失维度 null、注明时间范围）。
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
const A = "77777777-7777-7777-7777-77777777777a";
const B = "77777777-7777-7777-7777-77777777777b";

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

async function setIdentity(uid) {
  await client.query("reset role");
  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${uid}"}'`);
}

await client.connect();
try {
  await client.query("begin");

  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'a05x@test.local','authenticated','x',now())",
    [A],
  );
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'b05x@test.local','authenticated','x',now())",
    [B],
  );

  await setIdentity(A);

  // ---- 1. 空库：仅 Home Base 默认解锁，其余区域未解锁且不落库 ----
  const empty = (await client.query("select public.evaluate_region_unlocks()")).rows[0].evaluate_region_unlocks;
  const byKey = Object.fromEntries(empty.map((r) => [r.key, r]));
  check("空库 Home Base 默认解锁", byKey.home_base.unlocked === true, "home_base");
  check("空库其余区域未解锁",
    ["knowledge_hub", "creative_studio", "finance_center", "health_garden", "exploration_zone", "career_district"]
      .every((k) => byKey[k].unlocked === false), "locked");
  const emptyRows = (await client.query("select count(*)::int n from public.player_region_unlocks where user_id=$1", [A])).rows[0].n;
  check("未解锁区域不写入解锁记录", emptyRows === 1, `rows=${emptyRows}`);

  // ---- 2. 造真实数据：学习技能 / 2 个人生事件 / 1 个目标 / 1 笔收入 ----
  await client.query(
    "insert into public.skills (user_id, name, category) values ($1,'产品思维','学习')", [A],
  );
  await client.query("insert into public.life_events (user_id, title) values ($1,'第一次独立拍片')", [A]);
  await client.query("insert into public.life_events (user_id, title) values ($1,'跑完 5 公里')", [A]);
  await client.query("insert into public.goals (user_id, category, title) values ($1,'long_term','杭州定居')", [A]);
  await client.query(
    "insert into public.finance_transactions (user_id, type, amount, currency, occurred_at) values ($1,'income',3000,'CNY',now())", [A],
  );

  const after = (await client.query("select public.evaluate_region_unlocks()")).rows[0].evaluate_region_unlocks;
  const byKey2 = Object.fromEntries(after.map((r) => [r.key, r]));
  check("学习技能解锁 Knowledge Hub", byKey2.knowledge_hub.unlocked === true, `ev=${JSON.stringify(byKey2.knowledge_hub.evidence)}`);
  check("2 个人生事件解锁 Exploration Zone", byKey2.exploration_zone.unlocked === true, `events=${byKey2.exploration_zone.evidence.lifeEvents}`);
  check("存在目标解锁 Career District", byKey2.career_district.unlocked === true, "goal");
  check("财务记录解锁 Finance Center", byKey2.finance_center.unlocked === true, "finance");
  check("无创造类技能 Creative Studio 仍锁定", byKey2.creative_studio.unlocked === false, "locked");
  check("无健康类技能 Health Garden 仍锁定", byKey2.health_garden.unlocked === false, "locked");

  const unlockRows = (await client.query("select region_key from public.player_region_unlocks where user_id=$1 order by region_key", [A])).rows;
  check("解锁记录落库且含证据", unlockRows.length === 5, `rows=${unlockRows.length}`);

  // ---- 3. 随机事件：关闭后不可领奖；领奖兑现可兑现奖励并追溯；防重复 ----
  const e1 = await scalar(
    `insert into public.random_events (user_id, event_key, event_type, title, description, reward, trace)
     values ($1,'daily:2026-12-03','daily_challenge','今日挑战','完成一项收尾任务',
       '{"xp":20,"gold":10}'::jsonb, '{"source":"daily","daily_date":"2026-12-03"}'::jsonb)
     returning id`, [A],
  );
  await client.query("select public.dismiss_random_event($1)", [e1.id]);
  const e1row = await scalar("select status from public.random_events where id=$1", [e1.id]);
  check("用户可关闭随机事件", e1row.status === "dismissed", e1row.status);
  await expectError("已关闭事件不可领奖", async () => {
    await client.query("select public.claim_random_event($1)", [e1.id]);
  }, "cannot be claimed");

  const e2 = await scalar(
    `insert into public.random_events (user_id, event_key, event_type, title, description, reward, trace)
     values ($1,'hidden:explore-01','hidden_achievement','探索先锋','完成首次外出探索',
       '{"xp":15,"achievement":{"title":"探索先锋","rarity":"rare"}}'::jsonb,
       '{"source":"hidden"}'::jsonb)
     returning id`, [A],
  );
  await client.query("select public.claim_random_event($1)", [e2.id]);
  const e2row = await scalar("select status, claimed_at, trace from public.random_events where id=$1", [e2.id]);
  check("事件领奖后状态 claimed 且有领取追溯", e2row.status === "claimed" && !!e2row.claimed_at && !!e2row.trace.claimed_at, e2row.status);

  const xpRow = await scalar(
    "select xp_delta, ref_type from public.xp_transactions where ref_id=$1 and ref_type='random_event'", [e2.id],
  );
  check("XP 奖励入账可追溯", xpRow && xpRow.xp_delta === 15, `xp=${xpRow?.xp_delta}`);
  const achRow = await scalar(
    "select code, title, is_hidden, rarity from public.achievements where code=$1", [`event_hidden:explore-01`],
  );
  check("隐藏成就兑现落库", achRow && achRow.title === "探索先锋" && achRow.is_hidden === true && achRow.rarity === "rare",
    `code=${achRow?.code},rarity=${achRow?.rarity}`);
  const traceEvt = await scalar(
    "select event_type, meta from public.game_events where ref_id=$1 and event_type='RANDOM_EVENT_CLAIMED'", [e2.id],
  );
  check("领奖写入游戏事件追溯", !!traceEvt && traceEvt.event_type === "RANDOM_EVENT_CLAIMED", traceEvt?.event_type ?? "无");

  await expectError("重复领奖被拒", async () => {
    await client.query("select public.claim_random_event($1)", [e2.id]);
  }, "already claimed");

  // ---- 4. AI 草稿：确认后入库并回填关联；拒绝不落表；不可越权 ----
  const d1 = await scalar(
    `insert into public.ai_drafts (user_id, draft_kind, source_feature, prompt, payload)
     values ($1,'goal','goal_breakdown','拆解长期目标',
       '{"title":"练出薄肌","category":"long_term","priority":4}'::jsonb)
     returning id`, [A],
  );
  await client.query("select public.confirm_ai_draft($1)", [d1.id]);
  const d1row = await scalar("select status, linked_record_id, confirmed_at from public.ai_drafts where id=$1", [d1.id]);
  check("AI 目标草稿确认后入库并回填关联", d1row.status === "confirmed" && !!d1row.linked_record_id && !!d1row.confirmed_at,
    `linked=${d1row.linked_record_id}`);
  const goalRow = await scalar("select title, status from public.goals where id=$1", [d1row.linked_record_id]);
  check("确认草稿生成真实目标记录", goalRow && goalRow.title === "练出薄肌" && goalRow.status === "active", goalRow?.title);

  const d2 = await scalar(
    `insert into public.ai_drafts (user_id, draft_kind, source_feature, payload)
     values ($1,'quest','today_suggest','{"title":"被拒绝的建议"}'::jsonb) returning id`, [A],
  );
  await client.query("select public.dismiss_ai_draft($1)", [d2.id]);
  const d2row = await scalar("select status from public.ai_drafts where id=$1", [d2.id]);
  const rejectedQuest = (await client.query("select count(*)::int n from public.quests where title=$1", ["被拒绝的建议"])).rows[0].n;
  check("拒绝草稿不落业务表", d2row.status === "dismissed" && rejectedQuest === 0, `quests=${rejectedQuest}`);

  await setIdentity(B);
  await expectError("B 不能确认 A 的草稿", async () => {
    await client.query("select public.confirm_ai_draft($1)", [d1.id]);
  }, "draft not found");

  // ---- 5. 年度人生回顾：时间范围注明；缺失维度 null；真实数据聚合 ----
  await setIdentity(B);
  const emptyReview = (await client.query("select public.yearly_review(2026)")).rows[0].yearly_review;
  check("空用户年度回顾注明年份范围", emptyReview.period.year === 2026 && !!emptyReview.period.start && !!emptyReview.period.end,
    `year=${emptyReview.period.year}`);
  check("空用户流水/收支返回 null（不填假数）",
    emptyReview.xpTotal === null && emptyReview.goldEarned === null &&
    emptyReview.incomeTotal === null && emptyReview.expenseTotal === null,
    `xp=${emptyReview.xpTotal},income=${emptyReview.incomeTotal}`);
  check("空用户计数为 0 且标注无财务数据", emptyReview.questsDone === 0 && emptyReview.hasFinance === false, "zero");

  await setIdentity(A);
  const review = (await client.query("select public.yearly_review(2026)")).rows[0].yearly_review;
  check("年度回顾聚合人生事件数", review.lifeEvents === 2, `events=${review.lifeEvents}`);
  check("年度回顾聚合目标数", review.goalsActive >= 1, `active=${review.goalsActive}`);
  check("年度回顾聚合收入（有财务记录）", review.incomeTotal !== null && Number(review.incomeTotal) === 3000,
    `income=${review.incomeTotal},cur=${review.currency}`);
  check("年度回顾聚合本年入账 XP", review.xpTotal !== null && Number(review.xpTotal) === 15, `xp=${review.xpTotal}`);
  check("年度回顾含技能清单与时间范围", Array.isArray(review.skillGrowth) && review.skillGrowth.length >= 1 && review.period.year === 2026,
    `skills=${review.skillGrowth.length}`);

  // ---- 6. RLS 隔离：B 读不到 A 的解锁/事件/草稿 ----
  const visUnlock = (await client.query("select count(*)::int n from public.player_region_unlocks where user_id=$1", [B])).rows[0].n;
  const visEvent = (await client.query("select count(*)::int n from public.random_events where user_id=$1", [B])).rows[0].n;
  const visDraft = (await client.query("select count(*)::int n from public.ai_drafts where user_id=$1", [B])).rows[0].n;
  check("RLS：B 名下无 A 的区域记录", visUnlock === 0, `unlock=${visUnlock}`);
  check("RLS：B 名下无 A 的随机事件", visEvent === 0, `event=${visEvent}`);
  check("RLS：B 名下无 A 的 AI 草稿", visDraft === 0, `draft=${visDraft}`);

  await client.query("reset role");
} catch (e) {
  console.error("测试执行异常:", e.message, e.code ?? "");
  fail += 1;
} finally {
  await client.query("rollback").catch(() => {});
  await client.end();
}

console.log(`\n结果：${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
