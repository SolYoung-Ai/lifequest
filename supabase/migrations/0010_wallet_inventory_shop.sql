-- =============================================================================
-- LifeX Phase 03 · Wallet / Inventory / Subscriptions / Shop 数据扩展
-- 说明：
--  - 纯增量迁移，不修改/删除 0001–0009 历史表、约束与函数语义。
--  - 现实财务（finance_*）与游戏货币（game_wallets / gold_transactions）严格分表，
--    不混用余额口径；财务金额一律 NUMERIC(18,2)，游戏 GOLD 仍为整数。
--  - 现实物品/背包/订阅/愿望商品独立建模；兑换经受控 RPC 单事务完成。
-- 兼容：新表均可空或带默认值，不回填存量业务数据；私人表沿用 owner RLS。
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. 现实财务：账户 / 收支流水 / 资产 / 负债
-- ---------------------------------------------------------------------------

-- 资金账户：现金 / 银行卡 / 支付账户 / 投资账户 / 自定义
create table if not exists public.finance_accounts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  name        text not null,
  type        text not null default 'cash'
              check (type in ('cash', 'bank', 'payment', 'investment', 'custom')),
  currency    text not null default 'CNY',
  balance     numeric(18,2) not null default 0,
  institution text,
  note        text,
  status      text not null default 'active' check (status in ('active', 'archived')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists finance_accounts_user_idx
  on public.finance_accounts (user_id, status);

-- 收支流水：收入 / 支出 / 转账；方向由 type 表达，amount 非负
create table if not exists public.finance_transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  account_id    uuid references public.finance_accounts (id) on delete set null,
  type          text not null check (type in ('income', 'expense', 'transfer')),
  category      text,
  amount        numeric(18,2) not null check (amount >= 0),
  currency      text not null default 'CNY',
  counterparty  text,
  note          text,
  ref_type      text,
  ref_id        uuid,
  occurred_at   timestamptz not null default now(),
  status        text not null default 'active',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists finance_transactions_user_date_idx
  on public.finance_transactions (user_id, occurred_at desc);
create index if not exists finance_transactions_account_idx
  on public.finance_transactions (account_id);

-- 资产估值（与账户现金分开记账，避免重复计算）
create table if not exists public.finance_assets (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles (id) on delete cascade,
  name               text not null,
  category           text not null default 'other'
                     check (category in ('property', 'vehicle', 'collectible', 'investment', 'electronics', 'other', 'custom')),
  amount             numeric(18,2) not null default 0 check (amount >= 0),
  currency           text not null default 'CNY',
  valuation_date     date,
  source_account_id  uuid references public.finance_accounts (id) on delete set null,
  note               text,
  status             text not null default 'active' check (status in ('active', 'archived')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists finance_assets_user_idx
  on public.finance_assets (user_id, status);

-- 负债
create table if not exists public.finance_liabilities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  name        text not null,
  category    text not null default 'other'
              check (category in ('loan', 'credit', 'credit_card', 'borrow', 'mortgage', 'other', 'custom')),
  amount      numeric(18,2) not null default 0 check (amount >= 0),
  currency    text not null default 'CNY',
  due_date    date,
  note        text,
  status      text not null default 'active' check (status in ('active', 'archived')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists finance_liabilities_user_idx
  on public.finance_liabilities (user_id, status);

-- ---------------------------------------------------------------------------
-- 2. 现实物品 / 装备背包
-- ---------------------------------------------------------------------------

create table if not exists public.inventory_items (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.profiles (id) on delete cascade,
  name              text not null,
  category          text not null default 'lifestyle'
                    check (category in ('electronics', 'photo', 'ai_tool', 'software', 'learning', 'lifestyle', 'custom')),
  quality           text not null default 'common'
                    check (quality in ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  image_url         text,
  purchase_price    numeric(18,2),
  current_value     numeric(18,2),
  purchase_date     date,
  warranty_expires  date,
  subscription_expires date,
  slot              text not null default 'none'
                    check (slot in ('main_device', 'creative_tool', 'ai_tool', 'software', 'accessory', 'none')),
  status            text not null default 'owned'
                    check (status in ('owned', 'equipped', 'sold', 'retired')),
  note              text,
  metadata          jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists inventory_items_user_idx
  on public.inventory_items (user_id, status);
create index if not exists inventory_items_slot_idx
  on public.inventory_items (user_id, slot);

-- ---------------------------------------------------------------------------
-- 3. 订阅追踪（只记录与提醒，不执行真实支付）
-- ---------------------------------------------------------------------------

create table if not exists public.subscriptions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  service_name  text not null,
  category      text not null default 'software'
                check (category in ('gpt', 'claude', 'adobe', 'software', 'other')),
  start_date    date not null,
  expiry_date   date,
  period        text not null default 'monthly'
                check (period in ('monthly', 'yearly', 'one_time')),
  amount        numeric(18,2) not null default 0 check (amount >= 0),
  currency      text not null default 'CNY',
  auto_renew    boolean not null default false,
  remind_at     timestamptz,
  note          text,
  status        text not null default 'active' check (status in ('active', 'cancelled', 'expired')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists subscriptions_user_idx
  on public.subscriptions (user_id, status);
create index if not exists subscriptions_expiry_idx
  on public.subscriptions (user_id, expiry_date);

-- ---------------------------------------------------------------------------
-- 4. 商店商品与兑换记录
-- ---------------------------------------------------------------------------

create table if not exists public.shop_items (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  name            text not null,
  image_url       text,
  description     text,
  category        text,
  gold_price      integer not null default 0 check (gold_price >= 0),
  unlock_condition jsonb,
  redeem_limit    integer check (redeem_limit is null or redeem_limit >= 1),
  is_listed       boolean not null default true,
  is_custom       boolean not null default true,
  status          text not null default 'active' check (status in ('active', 'retired')),
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists shop_items_user_idx
  on public.shop_items (user_id, status, is_listed);

create table if not exists public.redemptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  shop_item_id    uuid not null references public.shop_items (id) on delete cascade,
  gold_spent      integer not null default 0 check (gold_spent >= 0),
  status          text not null default 'granted' check (status in ('granted', 'revoked')),
  idempotency_key text not null,
  redeemed_at     timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists redemptions_user_item_idx
  on public.redemptions (user_id, shop_item_id);

-- ---------------------------------------------------------------------------
-- 6. 兑换 RPC：单事务完成 归属/上架/解锁条件/次数/余额 校验 → 兑换记录 → 扣金币 → 流水 → 事件
--    失败整体回滚；幂等键防重复兑换；行锁防并发双花。
-- ---------------------------------------------------------------------------

create or replace function public.redeem_shop_item(p_item uuid, p_idempotency_key text)
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_user uuid := auth.uid();
  v_item public.shop_items;
  v_wallet public.game_wallets;
  v_profile public.profiles;
  v_redeemed integer;
  v_existing public.redemptions;
  v_balance_after integer;
  v_achievement_ok boolean;
  v_required_level integer;
  v_required_achievement text;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_idempotency_key is null or p_idempotency_key = '' then
    raise exception 'MISSING_IDEMPOTENCY_KEY';
  end if;

  -- 幂等：同一账号同一键只兑换一次
  select * into v_existing
    from public.redemptions
    where user_id = v_user and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object(
      'ok', true, 'already_redeemed', true,
      'redemption_id', v_existing.id,
      'gold_spent', v_existing.gold_spent,
      'gold_balance', (select balance from public.game_wallets where user_id = v_user)
    );
  end if;

  -- 归属校验 + 行锁
  select * into v_item
    from public.shop_items
    where id = p_item
    for update;
  if not found or v_item.user_id <> v_user then
    raise exception 'ITEM_NOT_FOUND';
  end if;

  -- 上架状态校验
  if not v_item.is_listed or v_item.status <> 'active' then
    raise exception 'ITEM_NOT_LISTED';
  end if;

  -- 解锁条件：等级 / 指定成就（条件为空则不限制）
  select * into v_profile from public.profiles where id = v_user;
  if v_item.unlock_condition is not null then
    v_required_level := (v_item.unlock_condition->>'required_level')::integer;
    if v_required_level is not null and v_profile.persona_level < v_required_level then
      raise exception 'CONDITION_NOT_MET';
    end if;
    v_required_achievement := v_item.unlock_condition->>'required_achievement';
    if v_required_achievement is not null then
      select exists(
        select 1 from public.achievements where user_id = v_user and code = v_required_achievement
      ) into v_achievement_ok;
      if not v_achievement_ok then
        raise exception 'CONDITION_NOT_MET';
      end if;
    end if;
  end if;

  -- 兑换次数限制（null 表示不限）
  select count(*) into v_redeemed
    from public.redemptions
    where user_id = v_user and shop_item_id = p_item and status = 'granted';
  if v_item.redeem_limit is not null and v_redeemed >= v_item.redeem_limit then
    raise exception 'LIMIT_REACHED';
  end if;

  -- 余额校验（行锁钱包，防并发双花）
  select * into v_wallet
    from public.game_wallets
    where user_id = v_user
    for update;
  if v_wallet.balance < v_item.gold_price then
    raise exception 'INSUFFICIENT_GOLD';
  end if;

  -- 写兑换记录
  insert into public.redemptions (user_id, shop_item_id, gold_spent, idempotency_key)
  values (v_user, p_item, v_item.gold_price, p_idempotency_key)
  returning * into v_existing;

  -- 扣金币（内部安全定义者记账；负余额由记账函数双保险拒绝）
  if v_item.gold_price > 0 then
    select balance_after into v_balance_after
    from public.apply_gold_transaction(
      v_user, -v_item.gold_price, 'spend', 'shop', p_item, v_item.name,
      'shop:' || p_item || ':' || p_idempotency_key
    );
  end if;

  -- 写游戏事件
  insert into public.game_events (user_id, event_type, title, summary, ref_type, ref_id, meta)
  values (v_user, 'ITEM_REDEEMED', v_item.name, '商店兑换', 'shop_item', p_item,
          jsonb_build_object('gold', v_item.gold_price, 'balance', v_balance_after));

  return jsonb_build_object(
    'ok', true, 'already_redeemed', false,
    'redemption_id', v_existing.id,
    'gold_spent', v_item.gold_price,
    'gold_balance', coalesce(v_balance_after, v_wallet.balance - v_item.gold_price)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. RLS：新私人表仅本人读写
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
  pol text;
begin
  foreach t in array array [
    'finance_accounts', 'finance_transactions', 'finance_assets', 'finance_liabilities',
    'inventory_items', 'subscriptions', 'shop_items', 'redemptions'
  ]
  loop
    foreach pol in array array ['owner_read', 'owner_insert', 'owner_update', 'owner_delete']
    loop
      execute format('drop policy if exists %I on public.%I', pol, t);
    end loop;
    perform public.apply_owner_rls(t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 8. 授权：兑换 RPC 给已认证用户；内部记账函数不授予
-- ---------------------------------------------------------------------------
grant execute on function public.redeem_shop_item(uuid, text) to authenticated;

