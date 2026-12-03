-- =============================================================================
-- 0013 安全加固（Phase 06 QA）：RPC 归属校验 + 内部函数授权收口
--
-- ⚠️ 本文件仅落版本库；未经生产库验证前不得 apply。
--
-- 改动范围：
--   1) unlock_eligibility_achievements：补 auth.uid() = p_user 归属校验，拒绝跨账号调用。
--   2) ensure_player_assets：收回 authenticated 直接执行授权；仅由触发器 / 内部
--      definer RPC / 库主调用，前端无直接调用入口。
--
-- 不改动（维持现状，避免破坏既有写入路径）：
--   · 表级 DML 授权：Next 服务端直写依赖 select/insert/update/delete，行级由 RLS 兜底。
--   · TRUNCATE：实测 authenticated 已被数据库拒绝，0002 未显式授予，无需额外收回。
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) 重建成就资格函数：补归属校验（security invoker，会话用户即被操作对象）
--    内部调用路径：complete_quest（definer）内以当前登录用户身份调用，auth.uid() = v_user，校验通过。
-- -----------------------------------------------------------------------------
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

  -- 归属校验：仅可对当前登录账号做资格判定；跨账号调用拒绝（42501）
  if auth.uid() is distinct from p_user then
    raise exception 'FORBIDDEN: user mismatch' using errcode = '42501';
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

-- -----------------------------------------------------------------------------
-- 2) 收口 ensure_player_assets：收回 PUBLIC 与 authenticated 直接执行授权。
--    该函数为 security definer 幂等补档，仅被建档触发器 handle_new_user、
--    内部 definer RPC 与库主兜底脚本调用；前端无需直接入口。
--    注意：PostgreSQL 默认对函数授予 PUBLIC EXECUTE，仅 revoke authenticated
--    不足以收口（authenticated 继承 PUBLIC），必须一并收回 PUBLIC。
--    收回后 owner（postgres）内部调用不受影响。
-- -----------------------------------------------------------------------------
revoke execute on function public.ensure_player_assets(uuid) from public;
revoke execute on function public.ensure_player_assets(uuid) from authenticated;
