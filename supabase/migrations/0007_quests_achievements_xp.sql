-- =============================================================================
-- LIFEQUEST 阶段 4C · QUESTS 任务系统 / ACHIEVEMENTS 成就系统 / XP 经验体系
-- 说明：
--  - quests 补充开始日期、优先级、完成凭证；任务类型收敛为主线/支线/日常/限时挑战/人生 Boss；
--  - achievements 补充成就图片、解锁条件描述、是否自定义；稀有度扩展到白金；
--  - 经验统一走 xp_transactions 流水，档案 persona_xp / persona_level 为派生余额；
--  - 关键写入（完成任务）由数据库函数在单事务内完成：归属校验 → 状态校验 → 防重复 →
--    更新任务状态 → 写经验流水 → 更新档案经验等级 → 检查成就解锁；行锁防止并发重复领奖。
--  - RLS 沿用阶段 2 owner 策略，本迁移不放开任何归属；函数为 security invoker，
--    表内语句仍受 RLS 约束。
-- 规则口径：未完成任务不扣经验；休息不降级；不设连续打卡。
-- =============================================================================

-- 1. 任务表补充列 -------------------------------------------------------------
alter table public.quests
  add column if not exists start_date timestamptz,
  add column if not exists priority   integer not null default 3,
  add column if not exists evidence   text;

-- 历史旧类型映射（空表时无实际影响）
update public.quests
set type = case type
  when 'weekly'      then 'side'
  when 'one_time'    then 'main'
  when 'goal_linked' then 'main'
  else type
end;

-- 取值约束
alter table public.quests drop constraint if exists quests_type_check;
alter table public.quests add constraint quests_type_check
  check (type in ('main', 'side', 'daily', 'challenge', 'boss'));

alter table public.quests drop constraint if exists quests_status_check;
alter table public.quests add constraint quests_status_check
  check (status in ('open', 'in_progress', 'done', 'abandoned'));

alter table public.quests drop constraint if exists quests_difficulty_check;
alter table public.quests add constraint quests_difficulty_check
  check (difficulty in ('easy', 'normal', 'hard'));

alter table public.quests drop constraint if exists quests_priority_check;
alter table public.quests add constraint quests_priority_check
  check (priority between 1 and 5);

-- 2. 成就表补充列 -------------------------------------------------------------
alter table public.achievements
  add column if not exists image_url   text,
  add column if not exists condition   jsonb,
  add column if not exists is_custom   boolean not null default false;

alter table public.achievements drop constraint if exists achievements_tier_check;
alter table public.achievements add constraint achievements_tier_check
  check (tier in ('bronze', 'silver', 'gold', 'platinum'));

-- 3. 成就资格判定函数：按当前真实统计解锁符合条件的预设成就（幂等） -------------
create or replace function public.unlock_eligibility_achievements(p_user uuid)
returns text[]
language plpgsql
security invoker
as $$
declare
  v_done int;
  v_active_goals int;
  v_active_skills int;
  v_unlocked text[] := '{}';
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

  -- 初露锋芒：完成 1 个任务
  if v_done >= 1 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'first_quest'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'first_quest', '初露锋芒', '完成第一个任务', 'sparkles', 'bronze', 'quest', now(), 'active');
    v_unlocked := v_unlocked || 'first_quest';
  end if;

  -- 渐入佳境：完成 5 个任务
  if v_done >= 5 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'five_quests'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'five_quests', '渐入佳境', '累计完成 5 个任务', 'zap', 'silver', 'quest', now(), 'active');
    v_unlocked := v_unlocked || 'five_quests';
  end if;

  -- 行动派：完成 10 个任务
  if v_done >= 10 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'ten_quests'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'ten_quests', '行动派', '累计完成 10 个任务', 'flame', 'gold', 'quest', now(), 'active');
    v_unlocked := v_unlocked || 'ten_quests';
  end if;

  -- 规划先行：建立 1 个目标
  if v_active_goals >= 1 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'first_goal'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'first_goal', '规划先行', '建立第一个人生目标', 'target', 'bronze', 'goal', now(), 'active');
    v_unlocked := v_unlocked || 'first_goal';
  end if;

  -- 技能启蒙：建立 1 项技能
  if v_active_skills >= 1 and not exists (
    select 1 from public.achievements where user_id = p_user and code = 'first_skill'
  ) then
    insert into public.achievements (user_id, code, title, description, icon, tier, source_type, unlocked_at, status)
    values (p_user, 'first_skill', '技能启蒙', '建立第一项技能', 'git-branch', 'bronze', 'skill', now(), 'active');
    v_unlocked := v_unlocked || 'first_skill';
  end if;

  return v_unlocked;
end;
$$;

-- 4. 完成任务：单事务关键写入流程 ---------------------------------------------
-- 流程：归属校验 → 当前状态校验 → 是否已完成防重 → 更新任务状态 →
--       写经验流水 → 更新档案经验 / 等级 → 检查成就解锁。
-- 行锁 for update 保证并发重复请求只生效一次；已完成再次调用返回 already_done 且不加经验。
create or replace function public.complete_quest(p_quest_id uuid, p_evidence text default null)
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_user uuid := auth.uid();
  v_quest public.quests%rowtype;
  v_balance integer;
  v_level integer;
  v_xp integer;
  v_new_unlocked text[];
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  -- 1. 归属校验 + 行锁（防止并发重复提交）
  select * into v_quest
    from public.quests
    where id = p_quest_id and user_id = v_user
    for update;

  if not found then
    raise exception 'QUEST_NOT_FOUND';
  end if;

  -- 3. 已完成：防重复领奖
  if v_quest.status = 'done' then
    return jsonb_build_object(
      'ok', true,
      'already_done', true,
      'xp', 0,
      'balance', (select persona_xp from public.profiles where id = v_user),
      'level', (select persona_level from public.profiles where id = v_user),
      'new_unlocked', '{}'::text[]
    );
  end if;

  -- 2. 状态校验：已放弃的任务不能完成
  if v_quest.status = 'abandoned' then
    raise exception 'QUEST_ABANDONED';
  end if;

  v_xp := coalesce(v_quest.xp_reward, 0);

  -- 4. 更新任务状态与完成凭证
  update public.quests
    set status = 'done',
        completed_at = now(),
        evidence = coalesce(nullif(p_evidence, ''), evidence)
    where id = p_quest_id and user_id = v_user;

  -- 5. 写入经验流水（余额快照随流水落库，前端不直接改经验数字）
  insert into public.xp_transactions (user_id, ref_type, ref_id, xp_delta, balance_after, detail)
  select
    v_user,
    'quest',
    p_quest_id,
    v_xp,
    coalesce((select persona_xp from public.profiles where id = v_user), 0) + v_xp,
    jsonb_build_object('title', v_quest.title, 'type', v_quest.type);

  -- 7. 更新档案经验与等级（经验只增不减；休息 / 未完成任务不触发降级）
  update public.profiles
    set persona_xp = persona_xp + v_xp,
        persona_level = greatest(1, floor((persona_xp + v_xp) / 100) + 1)
    where id = v_user
    returning persona_xp, persona_level into v_balance, v_level;

  -- 6. 检查成就解锁条件
  select public.unlock_eligibility_achievements(v_user) into v_new_unlocked;

  return jsonb_build_object(
    'ok', true,
    'already_done', false,
    'xp', v_xp,
    'balance', v_balance,
    'level', v_level,
    'new_unlocked', v_new_unlocked
  );
end;
$$;

-- 5. 授权：已认证用户可调用上述函数；行内写入仍受 RLS owner 策略约束 ------------
grant execute on function public.unlock_eligibility_achievements(uuid) to authenticated;
grant execute on function public.complete_quest(uuid, text) to authenticated;
