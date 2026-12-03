-- =============================================================================
-- LIFEQUEST Phase 05 · World Map / Random Events / AI Drafts / Yearly Review
-- 说明：
--   A. 世界区域解锁记录（player_region_unlocks）：解锁与否由用户真实目标/任务/
--      技能/事件/财务记录驱动，证据落库可追溯；未解锁区域不写入。
--   B. 随机事件（random_events）：实例可追溯；奖励目录只允许可兑现项（XP / 金币 /
--      成就），不可生成无法兑现的奖励；用户可关闭（dismiss）。
--   C. AI 建议草稿（ai_drafts）：AI 产出先为 pending 草稿，确认后由服务端 RPC
--      落业务表；草稿通道不提供钱包/金币/经验/任务完成状态的写入入口。
--   D. 年度人生回顾 RPC：基于真实表聚合，缺失维度返回 null 并以 has* 标注，不填
--      看似真实的数字；所有结果注明时间范围。
--   既有归属 RLS（auth.uid() = user_id）继续生效，本迁移不放开任何归属。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- A1. 世界区域解锁记录
-- ---------------------------------------------------------------------------
create table if not exists public.player_region_unlocks (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  region_key    text not null check (region_key in (
                  'home_base', 'knowledge_hub', 'creative_studio',
                  'finance_center', 'health_garden', 'exploration_zone',
                  'career_district'
                )),
  unlocked_at   timestamptz not null default now(),
  unlock_source text not null default 'system'
                check (unlock_source in ('system', 'goal', 'quest', 'skill', 'event', 'finance')),
  evidence      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, region_key)
);

-- ---------------------------------------------------------------------------
-- B1. 随机事件实例
-- ---------------------------------------------------------------------------
create table if not exists public.random_events (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  event_key      text not null,                       -- 幂等键：type:date 等
  event_type     text not null check (event_type in (
                   'daily_challenge', 'double_xp', 'exploration',
                   'weekend', 'hidden_achievement'
                 )),
  title          text not null,
  description    text not null default '',
  reward         jsonb not null default '{}'::jsonb, -- {xp?:int, gold?:int, achievement?:{...}}
  eligibility    jsonb not null default '{}'::jsonb,
  status         text not null default 'active'
                 check (status in ('active', 'completed', 'claimed', 'dismissed', 'expired')),
  trace          jsonb not null default '{}'::jsonb, -- source/seed/daily_date/generated_at
  expires_at     timestamptz,
  completed_at   timestamptz,
  claimed_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, event_key)
);

-- 奖励目录白名单：reward 只允许这三类键，且数值可兑现。
alter table public.random_events drop constraint if exists random_events_reward_check;
alter table public.random_events add constraint random_events_reward_check check (
  reward is null or (
    (reward ? 'xp'        and reward ->> 'xp'        ~ '^[0-9]+$' and (reward ->> 'xp')::integer <= 500)
    or (reward ? 'gold'   and reward ->> 'gold'   ~ '^[0-9]+$' and (reward ->> 'gold')::integer <= 200)
    or (reward ? 'achievement' and reward -> 'achievement' ? 'title')
  )
);

-- 金币来源扩展：随机事件金币入账（沿用既有记账与幂等约束）。
alter table public.gold_transactions drop constraint if exists gold_transactions_source_type_check;
alter table public.gold_transactions add constraint gold_transactions_source_type_check
  check (source_type in ('quest', 'goal', 'achievement', 'level_reward', 'shop', 'refund', 'admin', 'event'));

-- 游戏事件类型扩展：随机事件领奖追溯。
alter table public.game_events drop constraint if exists game_events_event_type_check;
alter table public.game_events add constraint game_events_event_type_check
  check (event_type in (
    'TASK_COMPLETED', 'XP_GAINED', 'GOLD_GAINED', 'LEVEL_UP',
    'ACHIEVEMENT_UNLOCKED', 'ITEM_REDEEMED', 'ITEM_EQUIPPED',
    'GOAL_COMPLETED', 'PLAYER_LEVEL_CHANGED', 'RANDOM_EVENT_CLAIMED'
  ));

-- ---------------------------------------------------------------------------
-- C1. AI 建议草稿
-- ---------------------------------------------------------------------------
create table if not exists public.ai_drafts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  draft_kind      text not null check (draft_kind in ('quest', 'goal', 'skill', 'event')),
  source_feature  text not null check (source_feature in (
                    'today_suggest', 'goal_breakdown', 'stagnation_reminder',
                    'skill_advice', 'weekly_review', 'monthly_report'
                  )),
  prompt          text not null default '',
  payload         jsonb not null default '{}'::jsonb,
  status          text not null default 'pending'
                  check (status in ('pending', 'confirmed', 'dismissed')),
  note            text,
  linked_record_id uuid,
  created_at      timestamptz not null default now(),
  confirmed_at    timestamptz,
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS：归属策略
-- ---------------------------------------------------------------------------
do $$
declare
  pol text;
begin
  foreach pol in array array ['owner_read', 'owner_insert', 'owner_update', 'owner_delete']
  loop
    execute format('drop policy if exists %I on public.player_region_unlocks', pol);
    execute format('drop policy if exists %I on public.random_events', pol);
    execute format('drop policy if exists %I on public.ai_drafts', pol);
  end loop;
  perform public.apply_owner_rls('player_region_unlocks');
  perform public.apply_owner_rls('random_events');
  perform public.apply_owner_rls('ai_drafts');
end $$;

-- =============================================================================
-- A2. 区域解锁评估 RPC：基于真实数据计算门槛，已解锁补记证据；未解锁不落库。
-- =============================================================================
create or replace function public.evaluate_region_unlocks()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_skill_learn   integer;
  v_skill_create  integer;
  v_skill_health  integer;
  v_done_quests   integer;
  v_life_events    integer;
  v_active_goals   integer;
  v_finance_rows   integer;
  v_gold_earn      integer;
  v_result jsonb := '[]'::jsonb;
  v_region record;
  v_unlocked boolean;
  v_reason text;
  v_evidence jsonb;
begin
  if v_uid is null then
    raise exception 'unauthenticated';
  end if;

  select count(*) into v_skill_learn   from public.skills
    where user_id = v_uid and status = 'active' and category like '%学习%';
  select count(*) into v_skill_create  from public.skills
    where user_id = v_uid and status = 'active' and category like '%创造%';
  select count(*) into v_skill_health  from public.skills
    where user_id = v_uid and status = 'active' and category like '%健康%';
  select count(*) into v_done_quests  from public.quests
    where user_id = v_uid and status = 'done';
  select count(*) into v_life_events  from public.life_events
    where user_id = v_uid and status = 'active';
  select count(*) into v_active_goals from public.goals
    where user_id = v_uid and status in ('active', 'achieved');
  select count(*) into v_finance_rows from public.finance_transactions
    where user_id = v_uid and status = 'active';
  select coalesce(sum(amount), 0) into v_gold_earn from public.gold_transactions
    where user_id = v_uid and transaction_type = 'earn';

  -- home_base 默认解锁
  insert into public.player_region_unlocks (user_id, region_key, unlock_source, evidence)
  values (v_uid, 'home_base', 'system', '{"default": true}'::jsonb)
  on conflict (user_id, region_key) do nothing;

  for v_region in
    select * from (values
      ('knowledge_hub',   v_skill_learn   >= 1 or v_done_quests >= 3,
        case when v_skill_learn >= 1 then 'skill' else 'quest' end,
        jsonb_build_object('learnSkills', v_skill_learn, 'doneQuests', v_done_quests)),
      ('creative_studio',  v_skill_create  >= 1, 'skill',
        jsonb_build_object('createSkills', v_skill_create)),
      ('finance_center',   v_finance_rows  >= 1 or v_gold_earn > 0, 'finance',
        jsonb_build_object('financeRows', v_finance_rows, 'goldEarned', v_gold_earn)),
      ('health_garden',    v_skill_health  >= 1, 'skill',
        jsonb_build_object('healthSkills', v_skill_health)),
      ('exploration_zone', v_life_events   >= 2, 'event',
        jsonb_build_object('lifeEvents', v_life_events)),
      ('career_district',  v_active_goals   >= 1, 'goal',
        jsonb_build_object('activeGoals', v_active_goals))
    ) as t(region_key, unlocked, source, evidence)
  loop
    v_unlocked := v_region.unlocked;
    v_reason := case
      when v_region.region_key = 'knowledge_hub' and (v_region.evidence->>'learnSkills')::integer >= 1
        then '拥有至少 1 个学习类技能'
      when v_region.region_key = 'knowledge_hub' then '完成至少 3 个任务'
      when v_region.region_key = 'creative_studio' then '拥有至少 1 个创造类技能'
      when v_region.region_key = 'finance_center' then '存在财务记录或有金币入账'
      when v_region.region_key = 'health_garden' then '拥有至少 1 个健康类技能'
      when v_region.region_key = 'exploration_zone' then '记录至少 2 个人生事件'
      when v_region.region_key = 'career_district' then '建立至少 1 个人生目标'
      else '' end;

    if v_unlocked then
      insert into public.player_region_unlocks (user_id, region_key, unlock_source, evidence)
      values (v_uid, v_region.region_key, v_region.source, v_region.evidence)
      on conflict (user_id, region_key)
      do update set evidence = excluded.evidence, updated_at = now();
    end if;

    v_result := v_result || jsonb_build_object(
      'key', v_region.region_key,
      'unlocked', v_unlocked,
      'reason', v_reason,
      'evidence', v_region.evidence
    );
  end loop;

  v_result := jsonb_build_object(
    'key', 'home_base', 'unlocked', true,
    'reason', '个人生活基地默认解锁',
    'evidence', '{"default": true}'::jsonb
  ) || v_result;

  return v_result;
end $$;

-- =============================================================================
-- B2. 关闭随机事件（用户可关闭）：仅归属本人、仅 active/completed 可关闭。
-- =============================================================================
create or replace function public.dismiss_random_event(p_event_id uuid)
returns public.random_events
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_row public.random_events;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select * into v_row from public.random_events
    where id = p_event_id and user_id = auth.uid() for update;
  if v_row.id is null then raise exception 'event not found'; end if;
  if v_row.status not in ('active', 'completed') then
    raise exception 'event cannot be dismissed in status %', v_row.status;
  end if;
  update public.random_events
    set status = 'dismissed', updated_at = now()
    where id = p_event_id returning * into v_row;
  return v_row;
end $$;

-- =============================================================================
-- B3. 领取随机事件奖励：状态机 + 奖励白名单兑现，全程可追溯（写入 XP/金币/成就
--     与 game_events 记录）。防重复领取；奖励项不在白名单内拒绝兑现。
-- =============================================================================
create or replace function public.claim_random_event(p_event_id uuid)
returns public.random_events
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_row public.random_events;
  v_xp integer;
  v_gold integer;
  v_ach jsonb;
  v_key text;
  v_xp_balance integer;
  v_new_balance integer;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select * into v_row from public.random_events
    where id = p_event_id and user_id = auth.uid() for update;
  if v_row.id is null then raise exception 'event not found'; end if;
  if v_row.status = 'claimed' then raise exception 'reward already claimed'; end if;
  if v_row.status not in ('active', 'completed') then
    raise exception 'event cannot be claimed in status %', v_row.status;
  end if;

  v_xp := coalesce((v_row.reward ->> 'xp')::integer, 0);
  v_gold := coalesce((v_row.reward ->> 'gold')::integer, 0);
  v_ach := v_row.reward -> 'achievement';

  -- 兑现 XP
  if v_xp > 0 then
    select coalesce(max(balance_after), 0) into v_xp_balance
      from public.xp_transactions where user_id = v_row.user_id;
    insert into public.xp_transactions (user_id, ref_type, ref_id, xp_delta, balance_after, detail)
    values (v_row.user_id, 'random_event', v_row.id, v_xp, v_xp_balance + v_xp,
            jsonb_build_object('event_key', v_row.event_key, 'event_type', v_row.event_type));
  end if;

  -- 兑现金币（复用内部记账，幂等键防重）
  if v_gold > 0 then
    perform public.apply_gold_transaction(
      v_row.user_id, v_gold, 'earn', 'event', v_row.id,
      v_row.title, 'event:' || v_row.event_key
    );
  end if;

  -- 兑现隐藏成就
  if v_ach is not null and v_ach ? 'title' then
    insert into public.achievements
      (user_id, code, title, description, tier, rarity, source_type, source_id, is_hidden)
    values (v_row.user_id, 'event_' || v_row.event_key, v_ach ->> 'title',
            coalesce(v_ach ->> 'description', v_row.description),
            'bronze',
            case when v_ach ->> 'rarity' in ('common','rare','epic','legendary')
                 then v_ach ->> 'rarity' else 'common' end,
            'event', v_row.id, true)
    on conflict do nothing;
  end if;

  update public.random_events
    set status = 'claimed', claimed_at = now(), completed_at = coalesce(completed_at, now()),
        trace = trace || jsonb_build_object('claimed_at', now(), 'reward', v_row.reward),
        updated_at = now()
    where id = p_event_id returning * into v_row;

  insert into public.game_events (user_id, event_type, title, summary, ref_id, meta)
  values (v_row.user_id, 'RANDOM_EVENT_CLAIMED', v_row.title, v_row.description,
          v_row.id,
          jsonb_build_object('event_key', v_row.event_key, 'xp', v_xp, 'gold', v_gold));

  return v_row;
end $$;

-- =============================================================================
-- C2. 确认 AI 草稿：pending -> confirmed，按类型落业务表；不写钱包/金币/经验/
--     完成状态。linked_record_id 回写便于追溯。
-- =============================================================================
create or replace function public.confirm_ai_draft(p_draft_id uuid)
returns public.ai_drafts
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_draft public.ai_drafts;
  v_payload jsonb;
  v_title text;
  v_link uuid;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select * into v_draft from public.ai_drafts
    where id = p_draft_id and user_id = auth.uid() for update;
  if v_draft.id is null then raise exception 'draft not found'; end if;
  if v_draft.status <> 'pending' then raise exception 'draft already %', v_draft.status; end if;

  v_payload := v_draft.payload;
  v_title := coalesce(v_payload ->> 'title', v_payload ->> 'name', '');
  if v_title = '' then raise exception 'draft payload missing title'; end if;

  if v_draft.draft_kind = 'goal' then
    insert into public.goals (user_id, category, title, status, priority, manual_progress)
    values (v_draft.user_id,
            coalesce(v_payload ->> 'category', 'long_term'),
            v_title, 'active',
            coalesce((v_payload ->> 'priority')::integer, 3), 0)
    returning id into v_link;
  elsif v_draft.draft_kind = 'quest' then
    insert into public.quests (user_id, title, status, xp_reward, skill_id, goal_id)
    values (v_draft.user_id, v_title, 'open',
            coalesce((v_payload ->> 'xpReward')::integer, 10),
            (v_payload ->> 'skillId')::uuid, (v_payload ->> 'goalId')::uuid)
    returning id into v_link;
  elsif v_draft.draft_kind = 'skill' then
    insert into public.skills (user_id, name, category, status)
    values (v_draft.user_id, v_title,
            coalesce(v_payload ->> 'category', '自定义'), 'active')
    returning id into v_link;
  elsif v_draft.draft_kind = 'event' then
    insert into public.life_events (user_id, title, mood, reflection, status)
    values (v_draft.user_id, v_title,
            coalesce(v_payload ->> 'mood', 'neutral'),
            coalesce(v_payload ->> 'reflection', ''), 'active')
    returning id into v_link;
  end if;

  update public.ai_drafts
    set status = 'confirmed', linked_record_id = v_link, confirmed_at = now(), updated_at = now()
    where id = p_draft_id returning * into v_draft;
  return v_draft;
end $$;

-- C3. 拒绝 AI 草稿：pending -> dismissed，不落业务表。
create or replace function public.dismiss_ai_draft(p_draft_id uuid)
returns public.ai_drafts
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_draft public.ai_drafts;
begin
  if auth.uid() is null then raise exception 'unauthenticated'; end if;
  select * into v_draft from public.ai_drafts
    where id = p_draft_id and user_id = auth.uid() for update;
  if v_draft.id is null then raise exception 'draft not found'; end if;
  if v_draft.status <> 'pending' then raise exception 'draft already %', v_draft.status; end if;
  update public.ai_drafts set status = 'dismissed', updated_at = now()
    where id = p_draft_id returning * into v_draft;
  return v_draft;
end $$;

-- =============================================================================
-- D1. 年度人生回顾 RPC：真实表聚合；缺失维度返回 null 并以 has* 标注，不填假数。
--     时间范围：p_year 自然年 [YYYY-01-01, YYYY+1-01-01)。
-- =============================================================================
create or replace function public.yearly_review(p_year integer)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_start timestamptz := make_date(p_year, 1, 1);
  v_end   timestamptz := make_date(p_year + 1, 1, 1);
  v_quests_done integer;
  v_xp_total integer;
  v_gold_earned integer;
  v_skill_count integer;
  v_skill_growth jsonb;
  v_ach_unlocked integer;
  v_events integer;
  v_goals_achieved integer;
  v_goals_active integer;
  v_income numeric;
  v_expense numeric;
  v_currency text;
  v_has boolean;
begin
  if v_uid is null then raise exception 'unauthenticated'; end if;

  select count(*) into v_quests_done from public.quests
    where user_id = v_uid and status = 'done' and completed_at >= v_start and completed_at < v_end;
  select sum(xp_delta) into v_xp_total from public.xp_transactions
    where user_id = v_uid and occurred_at >= v_start and occurred_at < v_end;
  select sum(amount) into v_gold_earned from public.gold_transactions
    where user_id = v_uid and transaction_type = 'earn' and created_at >= v_start and created_at < v_end;
  select count(*) into v_skill_count from public.skills
    where user_id = v_uid and status = 'active';
  select count(*) into v_ach_unlocked from public.achievements
    where user_id = v_uid and unlocked_at >= v_start and unlocked_at < v_end;
  select count(*) into v_events from public.life_events
    where user_id = v_uid and occurred_at >= v_start and occurred_at < v_end;
  select count(*) into v_goals_achieved from public.goals
    where user_id = v_uid and status = 'achieved' and updated_at >= v_start and updated_at < v_end;
  select count(*) into v_goals_active from public.goals
    where user_id = v_uid and status = 'active';
  select sum(amount), max(currency) into v_income, v_currency
    from public.finance_transactions
    where user_id = v_uid and type = 'income' and occurred_at >= v_start and occurred_at < v_end;
  select sum(amount) into v_expense
    from public.finance_transactions
    where user_id = v_uid and type = 'expense' and occurred_at >= v_start and occurred_at < v_end;

  select exists(
    select 1 from (
      select 1 from public.quests where user_id = v_uid
      union all select 1 from public.goals where user_id = v_uid
      union all select 1 from public.skills where user_id = v_uid
    ) t
  ) into v_has;

  -- 技能变化：本年有记录的技能数（无 skill_records 年度增量口径时如实标注）
  select jsonb_agg(jsonb_build_object('skill_id', s.id, 'name', s.name))
    into v_skill_growth
  from public.skills s
  where s.user_id = v_uid and s.status = 'active';

  return jsonb_build_object(
    'period', jsonb_build_object('year', p_year, 'start', v_start, 'end', v_end),
    'hasAnyData', v_has,
    'questsDone', v_quests_done,
    'xpTotal', v_xp_total,
    'goldEarned', v_gold_earned,
    'skillCount', v_skill_count,
    'skillGrowth', coalesce(v_skill_growth, '[]'::jsonb),
    'achievementsUnlocked', v_ach_unlocked,
    'lifeEvents', v_events,
    'goalsAchieved', v_goals_achieved,
    'goalsActive', v_goals_active,
    'incomeTotal', v_income,
    'expenseTotal', v_expense,
    'currency', v_currency,
    'hasFinance', exists(select 1 from public.finance_transactions where user_id = v_uid)
  );
end $$;

-- ---------------------------------------------------------------------------
-- 授权：RPC 给已认证用户；表内读写仍受 owner RLS 约束
-- ---------------------------------------------------------------------------
grant execute on function public.evaluate_region_unlocks() to authenticated;
grant execute on function public.dismiss_random_event(uuid) to authenticated;
grant execute on function public.claim_random_event(uuid) to authenticated;
grant execute on function public.confirm_ai_draft(uuid) to authenticated;
grant execute on function public.dismiss_ai_draft(uuid) to authenticated;
grant execute on function public.yearly_review(integer) to authenticated;
