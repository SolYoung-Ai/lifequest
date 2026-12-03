-- =============================================================================
-- LifeX Phase 04 · Avatar 外观组合 / 技能成长幂等 / 成就收藏扩展 / Journey 人生旅程
-- 说明：
--  - 纯增量迁移，不修改、不删除 0001–0010 的历史表、约束与函数语义。
--  - 玩家主档仍为 public.profiles；昵称/称号取 profiles.display_name/persona_title，
--    角色外观落 avatar_configs，装备展示关联 player_equipment；认证信息与角色信息分开管理。
--  - 六维属性沿用 player_stats / player_stat_logs：属性只由有效成长记录或明确用户记录产生，
--    本迁移不新增任何“随机加属性”的入口。
--  - 技能树沿用 skills / skill_relations / skill_records / quests.skill_id；
--    本迁移补幂等键与来源引用，防止同一完成记录重复增加技能经验。
--  - 成就：扩展自定义/隐藏/稀有度/图片/收藏/关联事件；同一 code 服务端唯一防重复解锁；
--    预设解锁仍由 unlock_eligibility_achievements 按真实统计判定。
--  - Journey：按自然日一条记录（心情/主观精力/日记/补记标记/记录时间）；
--    每日任务统计与当日奖励由 quests / game_events 按日期聚合，不冗余存假数据；
--    不自动生成心情与日记。
-- 兼容：新列均可空或带默认值，不回填存量用户。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Avatar 外观组件（2D 预设组合，可组合 / 可保存 / 可恢复）
-- ---------------------------------------------------------------------------
alter table public.avatar_configs
  add column if not exists hair_style   text,
  add column if not exists hair_color   text,
  add column if not exists outfit       text,
  add column if not exists accessory    text,
  add column if not exists background  text;

-- ---------------------------------------------------------------------------
-- 2. 技能成长记录：来源引用 + 幂等键（同一完成记录不重复加技能经验）
-- ---------------------------------------------------------------------------
alter table public.skill_records
  add column if not exists ref_id         uuid,
  add column if not exists idempotency_key text;

-- 同一账号同一幂等键只落一条技能成长记录（键可空，历史记录不受影响）
create unique index if not exists skill_records_idem_uidx
  on public.skill_records (user_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists skill_records_ref_idx
  on public.skill_records (skill_id, recorded_at desc);

-- ---------------------------------------------------------------------------
-- 3. 成就收藏扩展
-- ---------------------------------------------------------------------------
alter table public.achievements
  add column if not exists is_hidden     boolean not null default false,
  add column if not exists rarity       text not null default 'common',
  add column if not exists is_favorite   boolean not null default false,
  add column if not exists event_ref_id uuid references public.life_events (id) on delete set null;

alter table public.achievements drop constraint if exists achievements_rarity_check;
alter table public.achievements add constraint achievements_rarity_check
  check (rarity in ('common', 'rare', 'epic', 'legendary'));

-- 同一账号同一预设 code 只能解锁一次（自定义成就 code 为空/唯一生成值，不受此部分索引约束）
create unique index if not exists achievements_user_code_uidx
  on public.achievements (user_id, code)
  where code is not null;

create index if not exists achievements_user_favorite_idx
  on public.achievements (user_id, is_favorite desc);

-- ---------------------------------------------------------------------------
-- 4. Journey 人生旅程：按自然日一条真实记录
-- ---------------------------------------------------------------------------
create table if not exists public.journey_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  entry_date    date not null,
  mood          text check (mood in ('happy', 'calm', 'tired', 'anxious', 'sad', 'angry')),
  energy        integer check (energy between 1 and 5),
  diary         text,
  is_backfilled boolean not null default false,
  recorded_at   timestamptz not null default now(),
  note          jsonb not null default '{}'::jsonb,
  status        text not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, entry_date)
);

create index if not exists journey_entries_user_date_idx
  on public.journey_entries (user_id, entry_date desc);

-- 补记判定由服务端兜底：发生日早于当天即标记为补记，避免前端伪造补记时间口径。
create or replace function public.journey_mark_backfilled()
returns trigger
language plpgsql
as $$
begin
  if NEW.entry_date is not null and NEW.entry_date < current_date then
    NEW.is_backfilled := true;
  end if;
  return NEW;
end;
$$;

drop trigger if exists journey_entries_mark_backfilled on public.journey_entries;
create trigger journey_entries_mark_backfilled
  before insert on public.journey_entries
  for each row execute function public.journey_mark_backfilled();

drop trigger if exists set_updated_at on public.journey_entries;
create trigger set_updated_at before update on public.journey_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. RPC：保存 Avatar 外观组合（归属本人，与认证信息分离）
-- ---------------------------------------------------------------------------
create or replace function public.save_avatar(
  p_display_name text default null,
  p_title        text default null,
  p_hair_style   text default null,
  p_hair_color   text default null,
  p_outfit       text default null,
  p_accessory    text default null,
  p_background   text default null,
  p_avatar_url   text default null,
  p_avatar_key   text default null
) returns jsonb
language plpgsql
security invoker
as $$
declare
  v_user uuid := auth.uid();
  v_kind text := 'none';
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  -- 昵称 / 称号落玩家主档（空串归一为 null，不写空白昵称）
  update public.profiles
    set display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
        persona_title = nullif(trim(p_title), ''),
        updated_at = now()
    where id = v_user;

  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  -- 外观配置 1:1，懒初始化后 upsert
  insert into public.avatar_configs (user_id) values (v_user)
    on conflict (user_id) do nothing;

  if coalesce(nullif(p_avatar_url, ''), nullif(p_avatar_key, '')) is not null then
    v_kind := case when p_avatar_url is not null and p_avatar_url <> '' then 'uploaded' else 'preset' end;
  end if;

  update public.avatar_configs
    set avatar_kind   = v_kind,
        avatar_url    = nullif(p_avatar_url, ''),
        avatar_key    = nullif(p_avatar_key, ''),
        hair_style    = nullif(p_hair_style, ''),
        hair_color    = nullif(p_hair_color, ''),
        outfit        = nullif(p_outfit, ''),
        accessory     = nullif(p_accessory, ''),
        background    = nullif(p_background, ''),
        avatar_options = jsonb_build_object(
          'hairStyle',   nullif(p_hair_style, ''),
          'hairColor',   nullif(p_hair_color, ''),
          'outfit',      nullif(p_outfit, ''),
          'accessory',   nullif(p_accessory, ''),
          'background',  nullif(p_background, '')
        ),
        updated_at = now()
    where user_id = v_user;

  return jsonb_build_object(
    'ok', true,
    'user_id', v_user,
    'display_name', (select display_name from public.profiles where id = v_user),
    'persona_title', (select persona_title from public.profiles where id = v_user)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. RPC：登记自定义成就（服务端归属校验 + 关联事件归属校验 + 防重复）
-- ---------------------------------------------------------------------------
drop function if exists public.record_custom_achievement(text, text, text, text, text, uuid, boolean);

create or replace function public.record_custom_achievement(
  p_title        text,
  p_description  text default null,
  p_rarity       text default 'common',
  p_tier         text default 'bronze',
  p_image_url    text default null,
  p_event_ref_id uuid default null,
  p_is_hidden    boolean default false
) returns jsonb
language plpgsql
security invoker
as $$
declare
  v_user uuid := auth.uid();
  v_event_owner uuid;
  v_row  public.achievements%rowtype;
  v_code text;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if nullif(trim(p_title), '') is null then
    raise exception 'ACHIEVEMENT_TITLE_REQUIRED';
  end if;
  if p_rarity not in ('common', 'rare', 'epic', 'legendary') then
    raise exception 'INVALID_RARITY';
  end if;

  -- 关联事件必须属于本人，防止挂载他人事件
  if p_event_ref_id is not null then
    select user_id into v_event_owner from public.life_events where id = p_event_ref_id;
    if v_event_owner is null or v_event_owner <> v_user then
      raise exception 'EVENT_NOT_FOUND';
    end if;
  end if;

  v_code := 'custom-' || gen_random_uuid()::text;

  insert into public.achievements (
    user_id, code, title, description, icon, tier, rarity,
    image_url, condition, is_custom, is_hidden, event_ref_id,
    source_type, source_id, unlocked_at, status
  ) values (
    v_user, v_code, trim(p_title), nullif(trim(p_description), ''), 'medal',
    coalesce(p_tier, 'bronze'), p_rarity,
    nullif(p_image_url, ''), null, true, coalesce(p_is_hidden, false), p_event_ref_id,
    'custom', null, now(), 'active'
  ) returning * into v_row;

  insert into public.game_events (user_id, event_type, title, summary, ref_type, ref_id, meta)
  values (v_user, 'ACHIEVEMENT_UNLOCKED', v_row.title, v_row.description, 'achievement', v_row.id,
          jsonb_build_object('code', v_row.code, 'rarity', v_row.rarity, 'custom', true));

  return jsonb_build_object(
    'ok', true,
    'id', v_row.id,
    'code', v_row.code,
    'title', v_row.title,
    'rarity', v_row.rarity,
    'tier', v_row.tier,
    'is_custom', v_row.is_custom,
    'is_hidden', v_row.is_hidden,
    'event_ref_id', v_row.event_ref_id,
    'unlocked_at', v_row.unlocked_at
  );
end;
$$;

-- 收藏 / 取消收藏成就（归属校验）
create or replace function public.toggle_favorite_achievement(p_achievement_id uuid)
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_user uuid := auth.uid();
  v_row  public.achievements%rowtype;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_row from public.achievements
    where id = p_achievement_id and user_id = v_user
    for update;
  if not found then
    raise exception 'ACHIEVEMENT_NOT_FOUND';
  end if;

  update public.achievements
    set is_favorite = not is_favorite, updated_at = now()
    where id = p_achievement_id
    returning * into v_row;

  return jsonb_build_object('ok', true, 'id', v_row.id, 'is_favorite', v_row.is_favorite);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. RLS：Journey 新私人表仅本人读写；其余既有表沿用既有 owner 策略
-- ---------------------------------------------------------------------------
do $$
declare
  pol text;
begin
  foreach pol in array array ['owner_read', 'owner_insert', 'owner_update', 'owner_delete']
  loop
    execute format('drop policy if exists %I on public.journey_entries', pol);
  end loop;
  perform public.apply_owner_rls('journey_entries');
end $$;

-- ---------------------------------------------------------------------------
-- 8. 授权：RPC 给已认证用户；行内写入仍受 RLS owner 策略约束
-- ---------------------------------------------------------------------------
grant execute on function public.save_avatar(
  text, text, text, text, text, text, text, text, text
) to authenticated;

grant execute on function public.record_custom_achievement(
  text, text, text, text, text, uuid, boolean
) to authenticated;

grant execute on function public.toggle_favorite_achievement(uuid) to authenticated;
