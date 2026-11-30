-- =============================================================================
-- LIFEQUEST 阶段 4B · SKILLS 技能树系统
-- 说明：在阶段 2 skills 表上补充学习目标、解锁条件与技能状态；
--       父子层级复用 parent_skill_id；前置协同关系复用 skill_relations；
--       成长证据复用 skill_records；关联任务复用 quests.skill_id；
--       关联人生事件复用 entity_relations（source_type='skill'）。
--       RLS 沿用阶段 2 的 owner 策略，本迁移不放开任何归属。
-- =============================================================================

-- 1. 补充列：学习目标、解锁条件、技能状态
alter table public.skills
  add column if not exists learning_goal   text,
  add column if not exists unlock_condition text,
  add column if not exists state           text not null default 'exploring';

-- 2. 历史数据：已有经验的活动技能归入「学习中」，其余保持「未探索」
update public.skills
  set state = 'learning'
  where state = 'exploring' and xp > 0;

-- 3. 取值约束
alter table public.skills drop constraint if exists skills_state_check;
alter table public.skills add constraint skills_state_check
  check (state in ('exploring', 'learning', 'mastered', 'locked'));

alter table public.skills drop constraint if exists skills_level_check;
alter table public.skills add constraint skills_level_check
  check (level >= 1);

alter table public.skills drop constraint if exists skills_xp_check;
alter table public.skills add constraint skills_xp_check
  check (xp >= 0);
