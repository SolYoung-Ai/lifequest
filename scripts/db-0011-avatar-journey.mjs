// Phase 04 · Avatar 外观组合 / 技能成长幂等 / 成就收藏 / Journey 旅程（真实库，全程 ROLLBACK）。
// 覆盖：保存恢复、装备/归属关联、成长记录可追溯、成就合法解锁与防重、补记标注、RLS 隔离。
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

await client.connect();
try {
  await client.query("begin");

  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'a04x@test.local','authenticated','x',now())",
    [A],
  );
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'b04x@test.local','authenticated','x',now())",
    [B],
  );

  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${A}"}'`);

  // ---- 1. Avatar 外观组合保存 ----
  const av = (await client.query(
    `select * from public.save_avatar(
      $1,$2,$3,$4,$5,$6,$7,$8,$9
    )`,
    ["Sol Young", "首席编导", "short", "black", "hoodie", "earring", "studio", null, "preset-hoodie"],
  )).rows[0].save_avatar;
  check("保存 Avatar 返回成功", av.ok === true && av.display_name === "Sol Young", `name=${av.display_name},title=${av.persona_title}`);

  const cfg = await scalar("select * from public.avatar_configs where user_id=$1", [A]);
  check("外观组合落库（发型/发色/服装/配饰/背景）",
    cfg.hair_style === "short" && cfg.hair_color === "black" && cfg.outfit === "hoodie" &&
    cfg.accessory === "earring" && cfg.background === "studio",
    `hair=${cfg.hair_style},outfit=${cfg.outfit}`);
  check("头像类型与 key 恢复", cfg.avatar_kind === "preset" && cfg.avatar_key === "preset-hoodie", `kind=${cfg.avatar_kind}`);

  const prof = await scalar("select display_name, persona_title from public.profiles where id=$1", [A]);
  check("昵称/称号落玩家主档（与认证信息分离）", prof.display_name === "Sol Young" && prof.persona_title === "首席编导", `name=${prof.display_name}`);

  // 空昵称不覆盖既有
  await client.query("select * from public.save_avatar($1,$2)", ["", null]);
  const prof2 = await scalar("select display_name, persona_title from public.profiles where id=$1", [A]);
  check("空昵称不覆盖既有昵称/称号", prof2.display_name === "Sol Young" && prof2.persona_title === null, `name=${prof2.display_name},title=${prof2.persona_title}`);

  // ---- 2. 六维属性：当前值 + 成长历史 + 来源/快照/时间 ----
  const stats = await scalar("select attr_int, attr_str, attr_vit, attr_cha, attr_wis, attr_cre from public.player_stats where user_id=$1", [A]);
  check("六维属性默认值 5", [stats.attr_int, stats.attr_str, stats.attr_vit, stats.attr_cha, stats.attr_wis, stats.attr_cre].every(v => v === 5),
    `INT=${stats.attr_int} CRE=${stats.attr_cre}`);

  await client.query(
    `insert into public.player_stat_logs (user_id, attribute, delta, balance_after, source_type, source_id, note)
     values ($1,'wis',10,15,'quest',$2,'成长记录测试')`,
    [A, null],
  );
  const log = await scalar("select attribute, delta, balance_after, source_type, note, created_at from public.player_stat_logs where user_id=$1 order by created_at desc limit 1", [A]);
  check("属性成长记录可追溯（来源/快照/备注/时间）", log.attribute === "wis" && log.delta === 10 && log.balance_after === 15 && log.source_type === "quest" && !!log.created_at,
    `wis=${log.balance_after},src=${log.source_type}`);

  // ---- 3. 技能成长幂等：同一完成记录不重复加经验 ----
  const skill = await scalar(
    `insert into public.skills (user_id, name, category, state, level, xp, mastery)
     values ($1,'视觉叙事','创造','learning',1,0,'novice') returning id`,
    [A],
  );
  await client.query(
    `insert into public.skill_records (user_id, skill_id, change_type, amount, note, ref_id, idempotency_key)
     values ($1,$2,'gain',30,'quest:t-1',$3,'quest:t-1')`,
    [A, skill.id, skill.id],
  );
  await expectError("同幂等键重复写技能经验被唯一索引拦截", async () => {
    await client.query(
      `insert into public.skill_records (user_id, skill_id, change_type, amount, note, ref_id, idempotency_key)
       values ($1,$2,'gain',30,'dup',$3,'quest:t-1')`,
      [A, skill.id, skill.id],
    );
  }, "duplicate key");
  const recCount = (await client.query("select count(*)::int n from public.skill_records where user_id=$1 and skill_id=$2", [A, skill.id])).rows[0].n;
  check("技能成长记录仅 1 条（未重复加经验）", recCount === 1, `records=${recCount}`);

  // ---- 4. 成就：自定义登记 + 字段落库 + 事件 ----
  const ownEvent = await scalar(
    "insert into public.life_events (user_id, title, entry_type, mood, occurred_at) values ($1,'A 的重要事件','event','happy',now()) returning id",
    [A],
  );
  const ach = (await client.query(
    `select * from public.record_custom_achievement($1,$2,$3,$4,$5,$6,$7)`,
    ["第一支商业片", "独立完成全流程", "epic", "gold", null, ownEvent.id, false],
  )).rows[0].record_custom_achievement;
  check("自定义成就登记成功", ach.id != null && ach.is_custom === true, `rarity=${ach.rarity}`);
  check("成就稀有度/关联事件/隐藏标记落库", ach.rarity === "epic" && ach.event_ref_id === ownEvent.id && ach.is_hidden === false,
    `event=${ach.event_ref_id},hidden=${ach.is_hidden}`);
  const achEvt = (await client.query("select count(*)::int n from public.game_events where user_id=$1 and event_type='ACHIEVEMENT_UNLOCKED'", [A])).rows[0].n;
  check("成就解锁写系统事件", achEvt === 1, `events=${achEvt}`);

  await expectError("空成就标题被拒 ACHIEVEMENT_TITLE_REQUIRED", async () => {
    await client.query("select * from public.record_custom_achievement($1,$2,$3)", ["   ", null, "common"]);
  }, "ACHIEVEMENT_TITLE_REQUIRED");
  await expectError("非法稀有度被拒 INVALID_RARITY", async () => {
    await client.query("select * from public.record_custom_achievement($1,$2,$3)", ["测试", null, "diamond"]);
  }, "INVALID_RARITY");

  // 关联他人事件被拒（B 的事件以 superuser 落库，再切回 A 身份校验归属）
  await client.query("reset role");
  const otherEvent = await scalar(
    "insert into public.life_events (user_id, title, entry_type, occurred_at) values ($1,'B 的事件','event',now()) returning id",
    [B],
  );
  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${A}"}'`);
  await expectError("挂载他人事件被拒 EVENT_NOT_FOUND", async () => {
    await client.query("select * from public.record_custom_achievement($1,$2,$3,$4,$5,$6,$7)", ["越权成就", null, "common", "bronze", null, otherEvent.id, false]);
  }, "EVENT_NOT_FOUND");

  // 预设 code 唯一防重复解锁
  await client.query(
    `insert into public.achievements (user_id, code, title, tier, source_type, unlocked_at, status)
     values ($1,'first_quest','初露锋芒','bronze','quest',now(),'active')`,
    [A],
  );
  await expectError("同一预设 code 重复解锁被唯一索引拦截", async () => {
    await client.query(
      `insert into public.achievements (user_id, code, title, tier, source_type, unlocked_at, status)
       values ($1,'first_quest','初露锋芒','bronze','quest',now(),'active')`,
      [A],
    );
  }, "duplicate key");

  // 收藏翻转 + 他人成就不可操作
  const fav1 = (await client.query("select * from public.toggle_favorite_achievement($1)", [ach.id])).rows[0].toggle_favorite_achievement;
  check("收藏成就翻转成功", fav1.is_favorite === true, `favorite=${fav1.is_favorite}`);
  const fav2 = (await client.query("select * from public.toggle_favorite_achievement($1)", [ach.id])).rows[0].toggle_favorite_achievement;
  check("再次翻转取消收藏", fav2.is_favorite === false, `favorite=${fav2.is_favorite}`);
  await client.query("reset role");
  const bAch = await scalar(
    `insert into public.achievements (user_id, code, title, tier, source_type, unlocked_at, status)
     values ($1,'b-ach','B 的成就','silver','custom',now(),'active') returning id`,
    [B],
  );
  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${A}"}'`);
  await expectError("操作他人成就被拒 ACHIEVEMENT_NOT_FOUND", async () => {
    await client.query("select * from public.toggle_favorite_achievement($1)", [bAch.id]);
  }, "ACHIEVEMENT_NOT_FOUND");

  // ---- 5. Journey 旅程 ----
  const today = new Date().toISOString().slice(0, 10);
  const todayEntry = await scalar(
    `insert into public.journey_entries (user_id, entry_date, mood, energy, diary)
     values ($1,$2,'calm',4,'今天完成了方案') returning id, is_backfilled, recorded_at`,
    [A, today],
  );
  check("当日记录：非补记，记录时间落库", todayEntry.is_backfilled === false && !!todayEntry.recorded_at,
    `backfilled=${todayEntry.is_backfilled}`);

  const past = "2026-10-01";
  const pastEntry = await scalar(
    `insert into public.journey_entries (user_id, entry_date, mood, energy, diary)
     values ($1,$2,'tired',2,'补记一段历史') returning id, is_backfilled`,
    [A, past],
  );
  check("历史日期由服务端标记补记", pastEntry.is_backfilled === true, `backfilled=${pastEntry.is_backfilled}`);

  await expectError("同一自然日重复记录被唯一约束拦截", async () => {
    await client.query("insert into public.journey_entries (user_id, entry_date, mood) values ($1,$2,'happy')", [A, today]);
  }, "duplicate key");
  await expectError("非法心情取值被约束拦截", async () => {
    await client.query("insert into public.journey_entries (user_id, entry_date, mood) values ($1,$2,'excited')", [A, "2026-11-20"]);
  });
  await expectError("精力超出 1–5 被约束拦截", async () => {
    await client.query("insert into public.journey_entries (user_id, entry_date, energy) values ($1,$2,9)", [A, "2026-11-21"]);
  });

  // ---- 6. RLS 隔离：A 看不到 B 的私人数据 ----
  const avB = (await client.query("select count(*)::int n from public.avatar_configs where user_id=$1", [B])).rows[0].n;
  check("RLS：A 读不到 B 的头像配置", avB === 0, `visible=${avB}`);
  const achB = (await client.query("select count(*)::int n from public.achievements where user_id=$1", [B])).rows[0].n;
  check("RLS：A 读不到 B 的成就", achB === 0, `visible=${achB}`);
  const jnB = (await client.query("select count(*)::int n from public.journey_entries where user_id=$1", [B])).rows[0].n;
  check("RLS：A 读不到 B 的旅程记录", jnB === 0, `visible=${jnB}`);

  await expectError("RLS：A 不能插入 B 名下旅程记录", async () => {
    await client.query("insert into public.journey_entries (user_id, entry_date) values ($1,$2)", [B, today]);
  });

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
