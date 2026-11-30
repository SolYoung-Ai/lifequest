-- =============================================================================
-- LIFEQUEST 阶段 4A · PLAN 四级目标模型
-- 说明：在阶段 2 goals 表上补充开始时间、完成条件与用户明确确认进度；
--       四级层级（LIFE VISION / 长期目标 / 里程碑 / 行动计划）复用 category 字段。
--       关联任务复用 quests.goal_id；关联技能复用 entity_relations（source_type='goal'）。
--       既有 RLS 策略（auth.uid() = user_id）继续生效，本迁移不放开任何归属。
-- =============================================================================

-- 1. 扩展列：开始时间、完成条件、用户明确确认进度（0-100）
alter table public.goals
  add column if not exists start_date        date,
  add column if not exists success_criteria   text,
  add column if not exists manual_progress    integer not null default 0;

-- 2. 历史引导建议目标归入「长期目标」层级
update public.goals
  set category = 'long_term'
  where category = 'initial';

-- 3. 枚举与取值约束
alter table public.goals drop constraint if exists goals_category_check;
alter table public.goals add constraint goals_category_check
  check (category in ('vision', 'long_term', 'milestone', 'action'));

alter table public.goals drop constraint if exists goals_status_check;
alter table public.goals add constraint goals_status_check
  check (status in ('active', 'achieved', 'archived'));

alter table public.goals drop constraint if exists goals_priority_check;
alter table public.goals add constraint goals_priority_check
  check (priority between 1 and 5);

alter table public.goals drop constraint if exists goals_manual_progress_check;
alter table public.goals add constraint goals_manual_progress_check
  check (manual_progress between 0 and 100);
