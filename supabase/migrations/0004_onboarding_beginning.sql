-- =============================================================================
-- LIFEQUEST 阶段 3 · THE BEGINNING 人生初始化系统
-- 说明：在阶段 2 表结构上补充引导会话的草稿快照与分支标识。
--       不新建私人业务表；档案/画像/技能/目标仍复用既有表，RLS 与表级授权沿用 0001/0002。
-- =============================================================================

-- 引导会话：保存未确认的生成草稿（预览态）与命中的分支
alter table public.onboarding_sessions
  add column if not exists draft_snapshot jsonb,
  add column if not exists branch text;

-- 答案表：同一会话内同一题只保留一条最新答案，便于回改与恢复
create unique index if not exists onboarding_answers_session_question_uidx
  on public.onboarding_answers (session_id, question_key);
