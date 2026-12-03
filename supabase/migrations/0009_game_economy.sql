-- =============================================================================
-- LifeX Phase 02 · 数据库扩展：玩家角色 / 游戏货币 / 经验奖励 / 游戏事件
-- 说明：
--  - 纯增量迁移，不修改、不删除 0001–0008 的历史表、约束与函数语义。
--  - 现有 public.profiles 即玩家主档案（对应任务书 player_profiles），不重复建档案表。
--  - 货币与属性一律走流水/实例，前端不直接改余额；余额由受控数据库函数维护。
--  - 等级公式保持不变：level = greatest(1, floor(total_xp / 100) + 1)。
--  - 所有新私人表开启 RLS，仅本人读写；目录表对已认证用户只读。
-- 兼容：新列/新表均可空或带默认值，不回填存量用户；存量账号由兜底 RPC 懒初始化。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. 玩家角色：头像配置 / 六维属性 / 属性变更追溯 / 装备槽位
-- ---------------------------------------------------------------------------

-- 头像配置（1:1 档案）
create table if not exists public.avatar_configs (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  avatar_kind    text not null default 'none'
                 check (avatar_kind in ('none', 'preset', 'uploaded', 'generated')),
  avatar_key     text,
  avatar_url     text,
  avatar_options jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- 六维属性当前值（1:1 档案）。列名避开 SQL 类型关键字：
-- INT→attr_int, STR→attr_str, VIT→attr_vit, CHA→attr_cha, WIS→attr_wis, CRE→attr_cre
create table if not exists public.player_stats (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  attr_int   integer not null default 5 check (attr_int between 0 and 100),
  attr_str   integer not null default 5 check (attr_str between 0 and 100),
  attr_vit   integer not null default 5 check (attr_vit between 0 and 100),
  attr_cha   integer not null default 5 check (attr_cha between 0 and 100),
  attr_wis   integer not null default 5 check (attr_wis between 0 and 100),
  attr_cre   integer not null default 5 check (attr_cre between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 属性变更流水：每次属性变动记录来源与变更后快照，保证可追溯
create table if not exists public.player_stat_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  attribute     text not null check (attribute in ('int', 'str', 'vit', 'cha', 'wis', 'cre')),
  delta         integer not null,
  balance_after integer not null check (balance_after between 0 and 100),
  source_type   text not null check (source_type in ('quest', 'goal', 'skill', 'achievement', 'admin', 'manual')),
  source_id     uuid,
  note          text,
  created_at    timestamptz not null default now()
);

create index if not exists player_stat_logs_user_created_idx
  on public.player_stat_logs (user_id, created_at desc);

-- 当前装备槽位（头像 / 称号 / 徽章 / 消耗品）；同一槽位仅一件
create table if not exists public.player_equipment (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  slot          text not null check (slot in ('avatar', 'title', 'badge', 'consumable')),
  item_def_id   uuid,
  item_code     text,
  item_name     text,
  equipped_at   timestamptz not null default now(),
  status        text not null default 'equipped' check (status in ('equipped', 'unequipped')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, slot)
);

create index if not exists player_equipment_user_idx
  on public.player_equipment (user_id, status);

-- ---------------------------------------------------------------------------
-- 2. 游戏钱包 / 金币流水 / 奖励规则 / 等级奖励
-- ---------------------------------------------------------------------------

-- 钱包（1:1 档案）。GOLD 使用整数；表级约束禁止负余额。
create table if not exists public.game_wallets (
  user_id      uuid primary key references public.profiles (id) on delete cascade,
  balance      integer not null default 0 check (balance >= 0),
  total_earned integer not null default 0 check (total_earned >= 0),
  total_spent  integer not null default 0 check (total_spent >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 金币流水：所有余额变化必须落此表；幂等键防止重复交易。
-- amount 正为获取、负为消耗；balance_after 为变更后余额快照。
create table if not exists public.gold_transactions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  amount          integer not null,
  transaction_type text not null check (transaction_type in ('earn', 'spend', 'refund', 'adjust')),
  source_type     text not null check (source_type in ('quest', 'goal', 'achievement', 'level_reward', 'shop', 'refund', 'admin')),
  source_id       uuid,
  description     text,
  balance_after   integer not null check (balance_after >= 0),
  idempotency_key text not null,
  created_at      timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists gold_transactions_user_created_idx
  on public.gold_transactions (user_id, created_at desc);
create index if not exists gold_transactions_source_idx
  on public.gold_transactions (source_type, source_id);

-- 奖励规则目录：触发类型 + 来源键 → XP / GOLD 奖励。目录数据对已认证用户只读。
create table if not exists public.reward_rules (
  id           uuid primary key default gen_random_uuid(),
  code         text unique not null,
  name         text not null,
  trigger_type text not null check (trigger_type in ('quest_completed', 'achievement_unlocked', 'level_up', 'manual')),
  source_kind  text check (source_kind in ('quest_difficulty', 'quest_type', 'achievement_tier', 'level')),
  source_key   text,
  xp_reward    integer not null default 0 check (xp_reward >= 0),
  gold_reward  integer not null default 0 check (gold_reward >= 0),
  is_active    boolean not null default true,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 等级奖励记录：达到某等级可发放的奖励与领取状态
create table if not exists public.level_rewards (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  level        integer not null check (level >= 1),
  gold_reward  integer not null default 0 check (gold_reward >= 0),
  xp_reward    integer not null default 0 check (xp_reward >= 0),
  status       text not null default 'granted' check (status in ('pending', 'granted', 'claimed')),
  granted_at   timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, level)
);

-- ---------------------------------------------------------------------------
-- 3. 游戏事件日志 / 任务完成实例（周期任务防重）
-- ---------------------------------------------------------------------------

-- 系统侧活动日志：只追加，作为可追溯活动记录，不取代权威业务流水（xp/gold 流水）。
create table if not exists public.game_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  event_type  text not null check (event_type in (
                'TASK_COMPLETED', 'XP_GAINED', 'GOLD_GAINED', 'LEVEL_UP',
                'ACHIEVEMENT_UNLOCKED', 'ITEM_REDEEMED', 'ITEM_EQUIPPED',
                'GOAL_COMPLETED', 'PLAYER_LEVEL_CHANGED'
              )),
  title       text not null,
  summary     text,
  ref_type    text,
  ref_id      uuid,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists game_events_user_created_idx
  on public.game_events (user_id, created_at desc);

-- 任务完成实例：一次性任务靠 quests.status 防重；每日/每周重复任务用
-- occurrence_id 区分每个周期，同一周期重复提交不重复领奖。
create table if not exists public.quest_completions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  quest_id      uuid not null references public.quests (id) on delete cascade,
  occurrence_id uuid,
  evidence      text,
  completed_at  timestamptz not null default now()
);

-- 重复任务：同一任务同一周期实例仅一条完成记录
create unique index if not exists quest_completions_occurrence_uidx
  on public.quest_completions (quest_id, occurrence_id)
  where occurrence_id is not null;

create index if not exists quest_completions_user_idx
  on public.quest_completions (user_id, completed_at desc);

-- ---------------------------------------------------------------------------
-- 4. updated_at 触发器挂载（新表）
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array [
    'avatar_configs', 'player_stats', 'player_equipment',
    'game_wallets', 'gold_transactions', 'reward_rules', 'level_rewards'
  ]
  loop
    execute format(
      'drop trigger if exists set_updated_at on public.%I;
       create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. 受控初始化与记账函数（内部/安全定义者，不向前端暴露余额修改入口）
-- ---------------------------------------------------------------------------

-- 兜底懒初始化：为存量账号补齐钱包 / 头像配置 / 属性档（幂等，可重复调用）。
create or replace function public.ensure_player_assets(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if p_user is null then
    return;
  end if;

  insert into public.game_wallets (user_id) values (p_user)
    on conflict (user_id) do nothing;
  insert into public.avatar_configs (user_id) values (p_user)
    on conflict (user_id) do nothing;
  insert into public.player_stats (user_id) values (p_user)
    on conflict (user_id) do nothing;
end;
$$;

-- 内部金币记账：校验归属 → 幂等查重 → 行锁钱包 → 更新余额/累计 → 写流水。
-- 仅由数据库内部 RPC / 触发器调用，不授予 authenticated 直接执行；
-- 前端不得也无法直接修改余额数字。
create or replace function public.apply_gold_transaction(
  p_user            uuid,
  p_amount          integer,
  p_type            text,
  p_source_type     text,
  p_source_id       uuid,
  p_description     text,
  p_idempotency_key text
) returns public.gold_transactions
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  existing public.gold_transactions;
  v_wallet public.game_wallets;
  v_new_balance integer;
  v_row public.gold_transactions;
begin
  if p_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_amount is null or p_amount = 0 then
    raise exception 'INVALID_AMOUNT';
  end if;
  if p_idempotency_key is null or p_idempotency_key = '' then
    raise exception 'MISSING_IDEMPOTENCY_KEY';
  end if;

  -- 幂等：同一账号同一键只记账一次，重复调用返回已有流水
  select * into existing
    from public.gold_transactions
    where user_id = p_user and idempotency_key = p_idempotency_key;
  if found then
    return existing;
  end if;

  -- 行锁钱包，防止并发双花
  select * into v_wallet
    from public.game_wallets
    where user_id = p_user
    for update;

  if not found then
    insert into public.game_wallets (user_id) values (p_user)
      returning * into v_wallet;
  end if;

  v_new_balance := v_wallet.balance + p_amount;
  -- 表级 CHECK 兜底：负余额在此处拒绝并回滚整个事务
  if v_new_balance < 0 then
    raise exception 'INSUFFICIENT_GOLD';
  end if;

  update public.game_wallets
    set balance      = v_new_balance,
        total_earned = total_earned + greatest(p_amount, 0),
        total_spent  = total_spent  + greatest(-p_amount, 0)
    where user_id = p_user
    returning * into v_wallet;

  insert into public.gold_transactions (
    user_id, amount, transaction_type, source_type, source_id,
    description, balance_after, idempotency_key
  ) values (
    p_user, p_amount, p_type, p_source_type, p_source_id,
    p_description, v_new_balance, p_idempotency_key
  ) returning * into v_row;

  return v_row;
end;
$$;

-- 修复既有成就解锁函数：text[] || 'code' 会被解析为数组拼数组，导致右侧字符串
-- 被当作数组字面量解析（22P02）；改用 array_append。函数逻辑与 0007 保持一致。
create or replace function public.unlock_eligibility_achievements(p_user uuid)
returns text[]
language plpgsql
security invoker
as $$
declare
  v_done int;
  v_active_goals int;
  v_active_skills int;
  v_unlocked text[] := '{}'::text[];
begin
  if p_user is null then
    return v_unlocked;
  end if;

  select count(*) into v_done from public.quests
    where user_id = p_user and status = 'done';
  select count(*) into v_active_goals from public.goals
    where user_id = p_user and status = 'active';
  select count(*) into v_active_skills from public.skills
    where user_id = p_user and status = 'active';

  if v_done >= 1 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'first_quest'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'first_quest', '初露锋芒', '完成第一个任务', 'sparkles', 'bronze', 'quest', now(), 'active');
    v_unlocked := array_append(v_unlocked, 'first_quest');
  end if;

  if v_done >= 5 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'five_quests'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'five_quests', '渐入佳境', '累计完成 5 个任务', 'zap', 'silver', 'quest', now(), 'active');
    v_unlocked := array_append(v_unlocked, 'five_quests');
  end if;

  if v_done >= 10 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'ten_quests'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'ten_quests', '行动派', '累计完成 10 个任务', 'flame', 'gold', 'quest', now(), 'active');
    v_unlocked := array_append(v_unlocked, 'ten_quests');
  end if;

  if v_active_goals >= 1 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'first_goal'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'first_goal', '规划先行', '建立第一个人生目标', 'target', 'bronze', 'goal', now(), 'active');
    v_unlocked := array_append(v_unlocked, 'first_goal');
  end if;

  if v_active_skills >= 1 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'first_skill'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'first_skill', '技能启蒙', '建立第一项技能', 'git-branch', 'bronze', 'skill', now(), 'active');
    v_unlocked := array_append(v_unlocked, 'first_skill');
  end if;

  return v_unlocked;
end;
$$;

-- 扩展注册建档触发器：除 profiles / user_settings 外，懒创建游戏资产档。
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', '冒险家'));
  insert into public.user_settings (user_id) values (new.id);
  perform public.ensure_player_assets(new.id);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. 扩展完成任务 RPC：单事务完成 校验→记录→XP→技能经验→GOLD→成就→事件
--    保留旧返回字段（already_done/xp/balance/level/new_unlocked），新增金币/升级/事件。
-- ---------------------------------------------------------------------------

drop function if exists public.complete_quest(uuid, text);

create or replace function public.complete_quest(
  p_quest_id      uuid,
  p_evidence      text default null,
  p_occurrence_id uuid default null
) returns jsonb
language plpgsql
security invoker
as $$
declare
  v_user uuid := auth.uid();
  v_quest public.quests%rowtype;
  v_balance integer;
  v_level integer;
  v_old_level integer;
  v_xp integer;
  v_gold integer := 0;
  v_gold_balance integer;
  v_new_unlocked text[] := '{}';
  v_leveled_up boolean := false;
  v_completed boolean;
  v_is_recurring boolean;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  -- 1. 归属校验 + 行锁（防并发重复提交）
  select * into v_quest
    from public.quests
    where id = p_quest_id and user_id = v_user
    for update;

  if not found then
    raise exception 'QUEST_NOT_FOUND';
  end if;

  -- 2. 周期任务防重：同一 occurrence 已领奖则直接返回，不再发奖
  v_is_recurring := v_quest.type = 'daily';
  if p_occurrence_id is not null then
    select exists(
      select 1 from public.quest_completions
      where quest_id = p_quest_id and occurrence_id = p_occurrence_id
    ) into v_completed;
    if v_completed then
      return jsonb_build_object(
        'ok', true, 'already_done', true, 'xp', 0,
        'balance', (select persona_xp from public.profiles where id = v_user),
        'level',   (select persona_level from public.profiles where id = v_user),
        'gold', 0,
        'gold_balance', (select balance from public.game_wallets where user_id = v_user),
        'leveled_up', false,
        'new_unlocked', '{}'::text[]
      );
    end if;
  end if;

  -- 3. 一次性任务已完成：防重复领奖（重复任务不靠 status 防重，按 occurrence 区分周期）
  if not v_is_recurring and v_quest.status = 'done' then
    return jsonb_build_object(
      'ok', true, 'already_done', true, 'xp', 0,
      'balance', (select persona_xp from public.profiles where id = v_user),
      'level',   (select persona_level from public.profiles where id = v_user),
      'gold', 0,
      'gold_balance', (select balance from public.game_wallets where user_id = v_user),
      'leveled_up', false,
      'new_unlocked', '{}'::text[]
    );
  end if;

  -- 4. 已放弃不可完成
  if v_quest.status = 'abandoned' then
    raise exception 'QUEST_ABANDONED';
  end if;

  v_xp := coalesce(v_quest.xp_reward, 0);
  select persona_level into v_old_level from public.profiles where id = v_user;

  -- 规则金币：按任务难度匹配生效规则；无规则则 0（经济数值由 reward_rules 配置）
  select coalesce(gold_reward, 0) into v_gold
    from public.reward_rules
    where trigger_type = 'quest_completed'
      and source_kind = 'quest_difficulty'
      and source_key = v_quest.difficulty
      and is_active = true
    limit 1;
  v_gold := coalesce(v_gold, 0);

  -- 5. 更新任务状态与完成凭证（重复任务回到可再领状态，一次性任务置 done）
  update public.quests
    set status = case when v_is_recurring then 'open' else 'done' end,
        completed_at = now(),
        evidence = coalesce(nullif(p_evidence, ''), evidence)
    where id = p_quest_id and user_id = v_user;

  -- 6. 写完成实例（周期任务按 occurrence_id 区分）
  insert into public.quest_completions (user_id, quest_id, occurrence_id, evidence)
  values (v_user, p_quest_id, p_occurrence_id, nullif(p_evidence, ''));

  -- 7. 经验流水 + 档案经验 / 等级（公式不变：max(1, floor(xp/100)+1)）
  insert into public.xp_transactions (user_id, ref_type, ref_id, xp_delta, balance_after, detail)
  select v_user, 'quest', p_quest_id, v_xp,
    coalesce((select persona_xp from public.profiles where id = v_user), 0) + v_xp,
    jsonb_build_object('title', v_quest.title, 'type', v_quest.type);

  update public.profiles
    set persona_xp = persona_xp + v_xp,
        persona_level = greatest(1, floor((persona_xp + v_xp) / 100) + 1)
    where id = v_user
    returning persona_xp, persona_level into v_balance, v_level;

  -- 8. 技能经验：累加技能 XP 并写成长记录（不引入第二套技能等级公式）
  if v_quest.skill_id is not null then
    update public.skills
      set xp = xp + v_xp
      where id = v_quest.skill_id and user_id = v_user;
    insert into public.skill_records (user_id, skill_id, change_type, amount, note)
    values (v_user, v_quest.skill_id, 'gain', v_xp, 'quest:' || p_quest_id);
  end if;

  -- 9. 金币入账（幂等键绑定任务 + 周期实例）
  if v_gold > 0 then
    select balance_after into v_gold_balance
    from public.apply_gold_transaction(
      v_user, v_gold, 'earn', 'quest', p_quest_id,
      v_quest.title,
      'quest:' || p_quest_id || ':' || coalesce(p_occurrence_id::text, 'once')
    );
  end if;

  -- 10. 成就资格判定（复用既有幂等函数）
  v_new_unlocked := public.unlock_eligibility_achievements(v_user);

  v_leveled_up := v_level > v_old_level;

  -- 11. 写游戏事件日志（只追加，不取代 XP / GOLD 业务流水）
  insert into public.game_events (user_id, event_type, title, summary, ref_type, ref_id, meta)
  values (v_user, 'TASK_COMPLETED', v_quest.title, null, 'quest', p_quest_id,
          jsonb_build_object('xp', v_xp, 'gold', v_gold));
  if v_xp > 0 then
    insert into public.game_events (user_id, event_type, title, summary, ref_type, ref_id, meta)
    values (v_user, 'XP_GAINED', '获得经验', v_quest.title, 'quest', p_quest_id,
            jsonb_build_object('xp', v_xp, 'balance', v_balance));
  end if;
  if v_gold > 0 then
    insert into public.game_events (user_id, event_type, title, summary, ref_type, ref_id, meta)
    values (v_user, 'GOLD_GAINED', '获得金币', v_quest.title, 'quest', p_quest_id,
            jsonb_build_object('gold', v_gold, 'balance', v_gold_balance));
  end if;
  if v_leveled_up then
    insert into public.game_events (user_id, event_type, title, summary, ref_type, ref_id, meta)
    values (v_user, 'LEVEL_UP', '等级提升', '达到 Lv.' || v_level, 'profile', v_user,
            jsonb_build_object('level', v_level, 'xp', v_balance));
  end if;
  if array_length(v_new_unlocked, 1) is not null then
    insert into public.game_events (user_id, event_type, title, summary, ref_type, ref_id, meta)
    select v_user, 'ACHIEVEMENT_UNLOCKED', a.title, a.description, 'achievement', a.id,
           jsonb_build_object('code', a.code, 'tier', a.tier)
    from public.achievements a
    where a.user_id = v_user and a.code = any(v_new_unlocked::text[]);
  end if;

  return jsonb_build_object(
    'ok', true, 'already_done', false,
    'xp', v_xp, 'balance', v_balance, 'level', v_level,
    'gold', v_gold, 'gold_balance', v_gold_balance,
    'leveled_up', v_leveled_up,
    'new_unlocked', v_new_unlocked
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. RLS：新私人表仅本人读写；奖励规则目录对已认证用户只读
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
  pol text;
begin
  foreach t in array array [
    'avatar_configs', 'player_stats', 'player_stat_logs', 'player_equipment',
    'game_wallets', 'gold_transactions', 'level_rewards', 'game_events',
    'quest_completions'
  ]
  loop
    -- 可重入：先清理既有本人策略，再由辅助函数重建
    foreach pol in array array ['owner_read', 'owner_insert', 'owner_update', 'owner_delete']
    loop
      execute format('drop policy if exists %I on public.%I', pol, t);
    end loop;
    perform public.apply_owner_rls(t);
  end loop;
end $$;

-- 目录表：已认证可读（auth.uid() 非空即登录态；不依赖 auth.role() 角色 claim），
-- 写策略不开放（仅迁移 / 服务端安全定义者维护）
alter table public.reward_rules enable row level security;
drop policy if exists "reward_rules_read_authenticated" on public.reward_rules;
create policy "reward_rules_read_authenticated" on public.reward_rules
  for select using (auth.uid() is not null);

-- ---------------------------------------------------------------------------
-- 8. 授权：RPC 给已认证用户；内部记账函数不授予
-- ---------------------------------------------------------------------------
grant execute on function public.ensure_player_assets(uuid) to authenticated;
grant execute on function public.complete_quest(uuid, text, uuid) to authenticated;

-- 存量档案兜底：为迁移前已存在的账号补齐钱包 / 头像 / 属性档（幂等，不回填业务数据）
do $$
declare
  r record;
begin
  for r in select id from public.profiles loop
    perform public.ensure_player_assets(r.id);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 9. 默认奖励规则种子（机制就位；金币数值待产品口径确认，首版默认为 0）
-- ---------------------------------------------------------------------------
insert into public.reward_rules (code, name, trigger_type, source_kind, source_key, xp_reward, gold_reward)
values
  ('quest_easy',   '简单任务奖励', 'quest_completed', 'quest_difficulty', 'easy',   0, 0),
  ('quest_normal', '普通任务奖励', 'quest_completed', 'quest_difficulty', 'normal', 0, 0),
  ('quest_hard',   '困难任务奖励', 'quest_completed', 'quest_difficulty', 'hard',   0, 0)
on conflict (code) do nothing;

