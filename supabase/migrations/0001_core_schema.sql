-- =============================================================================
-- LIFEQUEST 阶段 2 · 核心库结构 + RLS + 私有存储桶
-- 说明：本迁移通过版本化文件维护，禁止在控制台手动补建不可追踪的表结构。
-- 所有私人业务表：主键 uuid、user_id 外键、created_at/updated_at、status。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 0. 通用函数：updated_at 自动维护
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. 档案与个人信息
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  display_name      text not null default '冒险家',
  persona_title     text,
  persona_level     integer not null default 1,
  persona_xp        integer not null default 0,
  avatar_url        text,
  bio               text,
  birth_date        date,
  life_vision       text,
  values            jsonb,
  onboarding_completed boolean not null default false,
  onboarding_step   integer not null default 0,
  status            text not null default 'active',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.personal_details (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  gender        text,
  location      text,
  occupation    text,
  education     text,
  interests     jsonb,
  about         text,
  contact       text,
  status        text not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id)
);

-- ---------------------------------------------------------------------------
-- 2. 引导问答与性格画像
-- ---------------------------------------------------------------------------
create table public.onboarding_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  status        text not null default 'in_progress', -- in_progress / completed / abandoned
  started_at    timestamptz not null default now(),
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.onboarding_answers (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references public.onboarding_sessions (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  question_key  text not null,
  answer_value  jsonb not null,
  answered_at   timestamptz not null default now(),
  status        text not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.personality_profiles (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  mbti          text,
  traits        jsonb,
  summary       text,
  generated_by  text not null default 'manual', -- manual / ai
  version       integer not null default 1,
  status        text not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. 目标与规划
-- ---------------------------------------------------------------------------
create table public.goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  category      text not null,
  title         text not null,
  description   text,
  horizon       text, -- short / medium / long
  target_date   date,
  priority      integer not null default 3,
  status        text not null default 'active', -- active / achieved / archived
  parent_goal_id uuid references public.goals (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.goal_relations (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  goal_id         uuid not null references public.goals (id) on delete cascade,
  related_goal_id uuid not null references public.goals (id) on delete cascade,
  relation        text not null default 'supports',
  status          text not null default 'active',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. 技能树
-- ---------------------------------------------------------------------------
create table public.skills (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  name            text not null,
  category        text,
  description     text,
  level           integer not null default 1,
  xp              integer not null default 0,
  mastery         text not null default 'novice',
  parent_skill_id uuid references public.skills (id) on delete set null,
  position        jsonb,
  status          text not null default 'active',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.skill_relations (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  source_skill_id uuid not null references public.skills (id) on delete cascade,
  target_skill_id uuid not null references public.skills (id) on delete cascade,
  relation        text not null default 'prerequisite',
  status          text not null default 'active',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.skill_records (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  skill_id    uuid not null references public.skills (id) on delete cascade,
  change_type text not null, -- gain / review / reset
  amount      integer not null default 0,
  note        text,
  recorded_at timestamptz not null default now(),
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. 任务、成就、人生事件
-- ---------------------------------------------------------------------------
create table public.quests (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  title           text not null,
  description     text,
  type            text not null default 'one_time', -- daily / weekly / one_time / goal_linked
  status          text not null default 'open', -- open / in_progress / done / abandoned
  difficulty      text not null default 'normal',
  xp_reward       integer not null default 0,
  skill_id        uuid references public.skills (id) on delete set null,
  goal_id         uuid references public.goals (id) on delete set null,
  recurrence_rule jsonb,
  due_date        timestamptz,
  completed_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.achievements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  code        text not null,
  title       text not null,
  description text,
  icon        text,
  tier        text not null default 'bronze',
  source_type text,
  source_id   uuid,
  unlocked_at  timestamptz not null default now(),
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.life_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  title       text not null,
  entry_type  text not null default 'journal', -- journal / event / experience / lesson
  content     jsonb,
  reflection  text,
  mood        text,
  tags        jsonb,
  occurred_at timestamptz not null default now(),
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6. 攻略、通用实体关系、流水、设置
-- ---------------------------------------------------------------------------
create table public.guides (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  title       text not null,
  category    text,
  tags        jsonb,
  content     jsonb,
  cover_url   text,
  visibility  text not null default 'private', -- private / system_template
  created_by  uuid references public.profiles (id) on delete set null,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.entity_relations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  source_type text not null,
  source_id   uuid not null,
  target_type text not null,
  target_id   uuid not null,
  relation    text not null,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.xp_transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  ref_type      text not null,
  ref_id        uuid,
  xp_delta      integer not null default 0,
  balance_after integer not null default 0,
  detail        jsonb,
  occurred_at    timestamptz not null default now(),
  status        text not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.user_settings (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  theme       text not null default 'auto',
  privacy     jsonb not null default '{}'::jsonb,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 7. 补充表：附件、AI 记录
-- ---------------------------------------------------------------------------
create table public.attachments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  owner_type  text not null, -- profile / life_event / guide
  owner_id    uuid not null,
  storage_path text not null,
  media_type  text not null default 'image',
  caption     text,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.ai_records (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  purpose     text not null,
  provider    text,
  model       text,
  messages    jsonb,
  tokens_used integer not null default 0,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 8. updated_at 触发器
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array [
    'profiles','personal_details','onboarding_sessions','onboarding_answers',
    'personality_profiles','goals','goal_relations','skills','skill_relations',
    'skill_records','quests','achievements','life_events','guides',
    'entity_relations','xp_transactions','user_settings','attachments','ai_records'
  ]
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 9. 注册新用户时自动创建 profiles / user_settings
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', '冒险家'));
  insert into public.user_settings (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===========================================================================
-- RLS：所有私人表默认仅本人可读写
-- ===========================================================================

-- 通用：为给定表启用 RLS 并生成本人 CRUD 策略
create or replace function public.apply_owner_rls(tbl text)
returns void
language plpgsql
as $$
begin
  execute format('alter table public.%I enable row level security', tbl);
  execute format('create policy "owner_read" on public.%I for select using (auth.uid() = user_id)', tbl);
  execute format('create policy "owner_insert" on public.%I for insert with check (auth.uid() = user_id)', tbl);
  execute format('create policy "owner_update" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl);
  execute format('create policy "owner_delete" on public.%I for delete using (auth.uid() = user_id)', tbl);
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array [
    'personal_details','onboarding_sessions','onboarding_answers',
    'personality_profiles','goals','goal_relations','skills','skill_relations',
    'skill_records','quests','achievements','life_events',
    'entity_relations','xp_transactions','attachments','ai_records'
  ]
  loop
    perform public.apply_owner_rls(t);
  end loop;
end $$;

-- profiles：主键即 auth.users.id，单独使用 id 做归属判断
alter table public.profiles enable row level security;
create policy "profiles_read" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete" on public.profiles for delete using (auth.uid() = id);

-- user_settings：1:1，本人读写
alter table public.user_settings enable row level security;
create policy "settings_read" on public.user_settings for select using (auth.uid() = user_id);
create policy "settings_insert" on public.user_settings for insert with check (auth.uid() = user_id);
create policy "settings_update" on public.user_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "settings_delete" on public.user_settings for delete using (auth.uid() = user_id);

-- guides：私有仅本人；系统模板对所有已认证用户可读
alter table public.guides enable row level security;
create policy "guides_private_read" on public.guides for select
  using (auth.uid() = created_by or visibility = 'system_template');
create policy "guides_owner_insert" on public.guides for insert with check (auth.uid() = created_by);
create policy "guides_owner_update" on public.guides for update using (auth.uid() = created_by) with check (auth.uid() = created_by);
create policy "guides_owner_delete" on public.guides for delete using (auth.uid() = created_by);

-- ===========================================================================
-- Storage：私有附件桶 + 仅所有者访问策略
-- ===========================================================================
insert into storage.buckets (id, name, public)
values ('attachments', 'attachments', false)
on conflict (id) do nothing;

create policy "attachments_owner_read" on storage.objects
  for select using (bucket_id = 'attachments' and auth.uid() = owner);
create policy "attachments_owner_insert" on storage.objects
  for insert with check (bucket_id = 'attachments' and auth.uid() = owner);
create policy "attachments_owner_update" on storage.objects
  for update using (bucket_id = 'attachments' and auth.uid() = owner)
  with check (bucket_id = 'attachments' and auth.uid() = owner);
create policy "attachments_owner_delete" on storage.objects
  for delete using (bucket_id = 'attachments' and auth.uid() = owner);
