-- =============================================================================
-- LIFEQUEST 阶段 2 修复 · 注册建档触发器改为安全定义者
-- 背景：GoTrue 以受限角色写入 auth.users，触发器内再插 profiles / user_settings
--       会被 RLS 的本人策略拦截（auth.uid() 为空），导致注册整体回滚，
--       前端表现为 “Database error saving new user”。
-- 方案：建档触发器声明 SECURITY DEFINER，使其绕过行级策略完成必要建档写入；
--       函数内只做建档，不暴露任何业务数据。
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
security definer
set search_path = public, auth
language plpgsql
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', '冒险家'));
  insert into public.user_settings (user_id) values (new.id);
  return new;
end;
$$;
