-- Phase 5 MVP: PAYG credits (1 USD = 100 BVcredit), crypto/manual top-up metadata,
-- data mode + welcome credit flags, catalog seed and service-role wallet RPCs.
-- No payments enabled and no AI/top-up flow built yet. Schema + RPC only.

-- ---------------------------------------------------------------------
-- 1) topup_orders: crypto + manual verification columns and status set
-- ---------------------------------------------------------------------
alter table public.topup_orders
  add column if not exists method text,
  add column if not exists usd_amount numeric(12,2),
  add column if not exists payment_ref text,
  add column if not exists proof_url text,
  add column if not exists verified_by uuid references auth.users (id),
  add column if not exists verified_at timestamptz,
  add column if not exists note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'topup_orders_method_check'
      and conrelid = 'public.topup_orders'::regclass
  ) then
    alter table public.topup_orders
      add constraint topup_orders_method_check
      check (method in ('crypto','manual'));
  end if;
end $$;

alter table public.topup_orders drop constraint if exists topup_orders_status_check;
alter table public.topup_orders
  add constraint topup_orders_status_check
  check (status in ('pending','pending_verification','paid','failed','rejected','refunded'));

create index if not exists topup_orders_status_idx on public.topup_orders (status, created_at desc);

-- ---------------------------------------------------------------------
-- 2) profiles: default data mode + welcome credit flag
-- ---------------------------------------------------------------------
alter table public.profiles
  add column if not exists default_data_mode text not null default 'demo',
  add column if not exists welcome_credit_granted boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_default_data_mode_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_default_data_mode_check
      check (default_data_mode in ('demo','live'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 3) feature_pricing (1 USD = 100 BVcredit)
-- ---------------------------------------------------------------------
create table if not exists public.feature_pricing (
  feature_key text primary key,
  credits_cost bigint not null check (credits_cost > 0),
  description text,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

comment on table public.feature_pricing is 'PAYG feature pricing catalog in BVcredit (1 USD = 100 BVcredit). Public read; writes service-role only.';

alter table public.feature_pricing enable row level security;

drop policy if exists "feature_pricing_read_public" on public.feature_pricing;
create policy "feature_pricing_read_public"
on public.feature_pricing
for select
to anon, authenticated
using (true);

insert into public.feature_pricing (feature_key, credits_cost, description, active)
values
  ('ai_analyst_message', 5,  'AI Analyst message (1 USD = 100 BVcredit)', true),
  ('screener_export',    10, 'Export screener results', true),
  ('save_analysis',      2,  'Save analysis to library', true)
on conflict (feature_key) do update
set credits_cost = excluded.credits_cost,
    description = excluded.description,
    active = excluded.active,
    updated_at = now();

-- ---------------------------------------------------------------------
-- 4) instruments catalog (22 demo symbols: 6 forex, 5 crypto, 11 stocks)
-- ---------------------------------------------------------------------
create table if not exists public.instruments (
  symbol text primary key,
  asset_class text not null check (asset_class in ('forex','crypto','stocks')),
  display_name text not null,
  active boolean not null default true,
  sort_order int not null default 0
);

comment on table public.instruments is 'Instrument catalog for terminal/market views. Public read.';

alter table public.instruments enable row level security;

drop policy if exists "instruments_read_public" on public.instruments;
create policy "instruments_read_public"
on public.instruments
for select
to anon, authenticated
using (true);

insert into public.instruments (symbol, asset_class, display_name, active, sort_order)
values
  -- Forex (6)
  ('EURUSD', 'forex', 'Euro / US Dollar', true, 10),
  ('GBPUSD', 'forex', 'British Pound / US Dollar', true, 20),
  ('USDJPY', 'forex', 'US Dollar / Japanese Yen', true, 30),
  ('AUDUSD', 'forex', 'Australian Dollar / US Dollar', true, 40),
  ('USDCAD', 'forex', 'US Dollar / Canadian Dollar', true, 50),
  ('XAUUSD', 'forex', 'Gold Spot / US Dollar', true, 60),
  -- Crypto (5)
  ('BTCUSD', 'crypto', 'Bitcoin', true, 110),
  ('ETHUSD', 'crypto', 'Ethereum', true, 120),
  ('SOLUSD', 'crypto', 'Solana', true, 130),
  ('BNBUSD', 'crypto', 'BNB', true, 140),
  ('XRPUSD', 'crypto', 'XRP', true, 150),
  -- Stocks (11)
  ('AAPL',  'stocks', 'Apple Inc.', true, 210),
  ('MSFT',  'stocks', 'Microsoft Corp.', true, 220),
  ('NVDA',  'stocks', 'NVIDIA Corp.', true, 230),
  ('TSLA',  'stocks', 'Tesla Inc.', true, 240),
  ('META',  'stocks', 'Meta Platforms Inc.', true, 250),
  ('GOOGL', 'stocks', 'Alphabet Inc.', true, 260),
  ('AMZN',  'stocks', 'Amazon.com Inc.', true, 270),
  ('SPY',   'stocks', 'SPDR S&P 500 ETF', true, 280),
  ('QQQ',   'stocks', 'Invesco QQQ Trust', true, 290),
  ('AMD',   'stocks', 'Advanced Micro Devices Inc.', true, 300),
  ('NFLX',  'stocks', 'Netflix Inc.', true, 310)
on conflict (symbol) do update
set asset_class = excluded.asset_class,
    display_name = excluded.display_name,
    active = excluded.active,
    sort_order = excluded.sort_order;

-- Keep active catalog to the 22 MVP symbols (deactivate older demo extras).
update public.instruments
set active = false
where symbol not in (
  'EURUSD','GBPUSD','USDJPY','AUDUSD','USDCAD','XAUUSD',
  'BTCUSD','ETHUSD','SOLUSD','BNBUSD','XRPUSD',
  'AAPL','MSFT','NVDA','TSLA','META','GOOGL','AMZN','SPY','QQQ','AMD','NFLX'
);

-- ---------------------------------------------------------------------
-- 5) Wallet RPCs: atomic, idempotent, service_role only
-- ---------------------------------------------------------------------

create or replace function public.debit_wallet(
  p_user_id uuid,
  p_amount numeric(12,2),
  p_idempotency_key text,
  p_ref_type text default null,
  p_ref_id text default null
)
returns table (
  ledger_id bigint,
  user_id uuid,
  amount_credits numeric(12,2),
  balance_after numeric(12,2),
  idempotent_replay boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.wallets%rowtype;
  v_existing public.wallet_ledger%rowtype;
  v_new_balance numeric(12,2);
  v_ledger_id bigint;
  v_entry_type text := 'adjustment';
begin
  if p_user_id is null then
    raise exception 'user_id_required';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount_must_be_positive';
  end if;
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'idempotency_key_required';
  end if;

  if p_ref_type = 'ai_usage' then
    v_entry_type := 'ai_usage';
  end if;

  -- Serialize per-user wallet mutations.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  -- Idempotent replay.
  select * into v_existing
  from public.wallet_ledger wl
  where wl.user_id = p_user_id
    and wl.idempotency_key = p_idempotency_key
  limit 1;

  if found then
    return query
    select v_existing.id, v_existing.user_id, v_existing.amount_credits, v_existing.balance_after, true;
    return;
  end if;

  insert into public.wallets (user_id, balance_credits)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.wallets w
  where w.user_id = p_user_id
  for update;

  if not found then
    raise exception 'wallet_not_found';
  end if;

  if v_wallet.balance_credits < p_amount then
    raise exception 'insufficient_credits';
  end if;

  v_new_balance := (v_wallet.balance_credits - p_amount);

  update public.wallets
  set balance_credits = v_new_balance,
      updated_at = now()
  where public.wallets.user_id = p_user_id;

  insert into public.wallet_ledger (
    user_id, amount_credits, balance_after, kind, entry_type,
    ref_type, ref_id, idempotency_key, note, metadata
  ) values (
    p_user_id,
    (0 - p_amount),
    v_new_balance,
    v_entry_type,
    v_entry_type,
    p_ref_type,
    p_ref_id,
    p_idempotency_key,
    case when p_ref_type is not null then 'Debit: ' || p_ref_type else 'Debit' end,
    jsonb_build_object('source', 'debit_wallet')
  )
  returning id into v_ledger_id;

  return query
  select v_ledger_id, p_user_id, (0 - p_amount)::numeric(12,2), v_new_balance, false;
end;
$$;

create or replace function public.credit_wallet(
  p_user_id uuid,
  p_amount numeric(12,2),
  p_entry_type text,
  p_idempotency_key text,
  p_ref_type text default null,
  p_ref_id text default null
)
returns table (
  ledger_id bigint,
  user_id uuid,
  amount_credits numeric(12,2),
  balance_after numeric(12,2),
  idempotent_replay boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_wallet public.wallets%rowtype;
  v_existing public.wallet_ledger%rowtype;
  v_new_balance numeric(12,2);
  v_ledger_id bigint;
  v_entry_type text;
begin
  if p_user_id is null then
    raise exception 'user_id_required';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount_must_be_positive';
  end if;
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'idempotency_key_required';
  end if;

  v_entry_type := lower(coalesce(p_entry_type, ''));
  if v_entry_type not in ('topup','ai_usage','refund','adjustment') then
    raise exception 'invalid_entry_type';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  -- Idempotent replay.
  select * into v_existing
  from public.wallet_ledger wl
  where wl.user_id = p_user_id
    and wl.idempotency_key = p_idempotency_key
  limit 1;

  if found then
    return query
    select v_existing.id, v_existing.user_id, v_existing.amount_credits, v_existing.balance_after, true;
    return;
  end if;

  insert into public.wallets (user_id, balance_credits)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  select * into v_wallet
  from public.wallets w
  where w.user_id = p_user_id
  for update;

  if not found then
    raise exception 'wallet_not_found';
  end if;

  v_new_balance := (v_wallet.balance_credits + p_amount);

  update public.wallets
  set balance_credits = v_new_balance,
      updated_at = now()
  where public.wallets.user_id = p_user_id;

  insert into public.wallet_ledger (
    user_id, amount_credits, balance_after, kind, entry_type,
    ref_type, ref_id, idempotency_key, note, metadata
  ) values (
    p_user_id,
    p_amount,
    v_new_balance,
    v_entry_type,
    v_entry_type,
    p_ref_type,
    p_ref_id,
    p_idempotency_key,
    case when p_ref_type is not null then 'Credit: ' || p_ref_type else 'Credit' end,
    jsonb_build_object('source', 'credit_wallet')
  )
  returning id into v_ledger_id;

  return query
  select v_ledger_id, p_user_id, p_amount, v_new_balance, false;
end;
$$;

create or replace function public.debit_feature(
  p_user_id uuid,
  p_feature_key text,
  p_idempotency_key text,
  p_ref_type text default null,
  p_ref_id text default null
)
returns table (
  ledger_id bigint,
  user_id uuid,
  amount_credits numeric(12,2),
  balance_after numeric(12,2),
  idempotent_replay boolean,
  feature_key text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_price numeric(12,2);
  v_ref_type text;
  r record;
begin
  if p_feature_key is null or btrim(p_feature_key) = '' then
    raise exception 'feature_key_required';
  end if;

  select fp.credits_cost::numeric(12,2) into v_price
  from public.feature_pricing fp
  where fp.feature_key = p_feature_key
    and fp.active = true;

  if v_price is null then
    raise exception 'feature_not_found_or_inactive';
  end if;

  v_ref_type := coalesce(nullif(btrim(p_ref_type), ''), 'feature:' || p_feature_key);

  select * into r
  from public.debit_wallet(p_user_id, v_price, p_idempotency_key, v_ref_type, p_ref_id);

  return query
  select r.ledger_id, r.user_id, r.amount_credits, r.balance_after, r.idempotent_replay, p_feature_key;
end;
$$;

revoke all on function public.debit_wallet(uuid, numeric, text, text, text) from public, anon, authenticated;
revoke all on function public.credit_wallet(uuid, numeric, text, text, text, text) from public, anon, authenticated;
revoke all on function public.debit_feature(uuid, text, text, text, text) from public, anon, authenticated;

grant execute on function public.debit_wallet(uuid, numeric, text, text, text) to service_role;
grant execute on function public.credit_wallet(uuid, numeric, text, text, text, text) to service_role;
grant execute on function public.debit_feature(uuid, text, text, text, text) to service_role;
