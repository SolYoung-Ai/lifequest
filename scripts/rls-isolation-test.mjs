// 阶段 2 门禁：跨账号 RLS 隔离测试。
// 在单个事务内构造用户 A / B，播种 A 的业务数据；切换为 B 的认证身份后，
// 校验 B 读不到、写不进、改不了、删不掉 A 的数据；正向控制：B 能读到自己的档案。
// 全程 ROLLBACK，不向线上库写入任何持久数据。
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
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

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

await client.connect();
try {
  await client.query("begin");

  // 播种：两个账号（触发器自动建档/设置），并写入 A 的业务数据
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'a@test.local','authenticated','x',now())",
    [A],
  );
  await client.query(
    "insert into auth.users (id, email, aud, encrypted_password, email_confirmed_at) values ($1,'b@test.local','authenticated','x',now())",
    [B],
  );
  await client.query(
    "insert into public.goals (user_id, category, title) values ($1,'action','A 的目标')",
    [A],
  );
  await client.query("insert into public.skills (user_id, name) values ($1,'A 的技能')", [A]);
  await client.query("insert into public.quests (user_id, title) values ($1,'A 的任务')", [A]);

  // 切换为 B 的已认证会话
  await client.query("set local role authenticated");
  await client.query(`set local request.jwt.claims = '{"sub":"${B}"}'`);

  const ownProfile = await client.query("select count(*)::int n from public.profiles where id = $1", [B]);
  check("正向控制：B 能读到自己的档案", ownProfile.rows[0].n === 1, `count=${ownProfile.rows[0].n}`);

  const crossGoal = await client.query("select count(*)::int n from public.goals where user_id = $1", [A]);
  check("越权读取：B 读不到 A 的目标", crossGoal.rows[0].n === 0, `count=${crossGoal.rows[0].n}`);

  const crossSkill = await client.query("select count(*)::int n from public.skills where user_id = $1", [A]);
  check("越权读取：B 读不到 A 的技能", crossSkill.rows[0].n === 0, `count=${crossSkill.rows[0].n}`);

  const crossQuest = await client.query("select count(*)::int n from public.quests where user_id = $1", [A]);
  check("越权读取：B 读不到 A 的任务", crossQuest.rows[0].n === 0, `count=${crossQuest.rows[0].n}`);

  const crossProfile = await client.query("select count(*)::int n from public.profiles where id = $1", [A]);
  check("越权读取：B 读不到 A 的档案", crossProfile.rows[0].n === 0, `count=${crossProfile.rows[0].n}`);

  // 越权写入：以 B 身份向归属 A 的表插入（拒绝会中止事务，用 savepoint 隔离）
  let insertDenied = false;
  await client.query("savepoint sp_cross_insert");
  try {
    await client.query(
      "insert into public.goals (user_id, category, title) values ($1,'action','越权写入')",
      [A],
    );
  } catch (e) {
    insertDenied = true;
  }
  await client.query("rollback to savepoint sp_cross_insert");
  check("越权写入：B 不能把数据写到 A 名下", insertDenied);

  // 越权更新 / 删除 A 的目标
  const upd = await client.query("update public.goals set title='被改' where user_id = $1", [A]);
  check("越权更新：B 改不了 A 的目标", upd.rowCount === 0, `rows=${upd.rowCount}`);

  const del = await client.query("delete from public.goals where user_id = $1", [A]);
  check("越权删除：B 删不掉 A 的目标", del.rowCount === 0, `rows=${del.rowCount}`);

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
