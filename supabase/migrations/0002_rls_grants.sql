-- =============================================================================
-- LIFEQUEST 阶段 2 · 角色授权（RLS 的表级前置）
-- 说明：RLS 策略负责“行级归属过滤”，但角色仍需先持有表级 DML 授权才能被放行；
--       两者缺一不可。anon（未登录）不授予私人表任何 DML，一律由 RLS 拒绝。
-- =============================================================================

-- 已认证用户：可访问 public 下私人表，具体可见/可写行由各表 RLS 策略判定
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- 后续新建表/序列默认授权给 authenticated，避免新增表再次出现 42501
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
