-- Phase 4 (prep): PAYG RPC + catalog tables
-- Safe to run after 20261222060000_phase3_members_schema.sql.
-- No payments enabled. No real AI billing enabled. Schema + RPC only.

-- ---------------------------------------------------------------------
-- 1) Patch existing tables (add missing columns / constraints)
-- ---------------------------------------------------------------------

-- wallet_ledger: add idempotency_key / entry_type (ref_type, ref_id already exist)
alter table public.wallet_ledger
  add column if not exists idempotency_key text,
  add column if not exists entry_type text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'wallet_ledger_entry_type_check'
      and conrelid = 'public.wallet_ledger'::regclass
  ) then
    alter table public.wallet_ledger
      add constraint wallet_ledger_entry_type_check
      check (entry_type in ('topup','ai_usage','refund','adjustment'));
  end if;
end $$;

-- Unique replay protection (NULL idempotency_key allowed; multiple NULLs are OK in Postgres UNIQUE)
create unique index if not exists wallet_ledger_user_idempotency_uidx
  on public.wallet_ledger (user_id, idempotency_key);

-- ai_usage: add missing columns (model already exists)
alter table public.ai_usage
  add column if not exists provider text,
  add column if not exists data_mode text not null default 'demo',
  add column if not exists request_id text;

create index if not exists ai_usage_request_id_idx on public.ai_usage (request_id) where request_id is not null;

-- ---------------------------------------------------------------------
-- 2) feature_pricing (public read catalog)
-- ---------------------------------------------------------------------
create table if not exists public.feature_pricing (
  feature_key text primary key,
  credits_cost bigint not null check (credits_cost > 0),
  description text,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

comment on table public.feature_pricing is 'PAYG feature pricing catalog. Public-readable; writes service-role only.';

alter table public.feature_pricing enable row level security;

drop policy if exists "feature_pricing_read_public" on public.feature_pricing;
create policy "feature_pricing_read_public"
on public.feature_pricing
for select
to anon, authenticated
using (true);

insert into public.feature_pricing (feature_key, credits_cost, description, active)
values
  ('ai_analyst_message', 1, 'AI Analyst message (per request)', true),
  ('screener_export', 2, 'Market screener export', true),
  ('save_analysis', 1, 'Save analysis snapshot', true)
on conflict (feature_key) do update
set credits_cost = excluded.credits_cost,
    description = excluded.description,
    active = excluded.active,
    updated_at = now();

-- ---------------------------------------------------------------------
-- 3) instruments catalog (public read)
-- ---------------------------------------------------------------------
create table if not exists public.instruments (
  symbol text primary key,
  asset_class text not null check (asset_class in ('forex','crypto','stocks')),
  display_name text not null,
  active boolean not null default true,
  sort_order int not null default 0
);

comment on table public.instruments is 'Instrument catalog for terminal/market views. Public-readable.';

alter table public.instruments enable row level security;

drop policy if exists "instruments_read_public" on public.instruments;
create policy "instruments_read_public"
on public.instruments
for select
to anon, authenticated
using (true);

insert into public.instruments (symbol, asset_class, display_name, active, sort_order)
values
  -- Forex (7)
  ('EURUSD', 'forex', 'Euro / US Dollar', true, 10),
  ('GBPUSD', 'forex', 'British Pound / US Dollar', true, 20),
  ('USDJPY', 'forex', 'US Dollar / Japanese Yen', true, 30),
  ('AUDUSD', 'forex', 'Australian Dollar / US Dollar', true, 40),
  ('USDCAD', 'forex', 'US Dollar / Canadian Dollar', true, 50),
  ('USDCHF', 'forex', 'US Dollar / Swiss Franc', true, 60),
  ('XAUUSD', 'forex', 'Gold Spot / US Dollar', true, 70),
  -- Crypto (7)
  ('BTCUSD', 'crypto', 'Bitcoin', true, 110),
  ('ETHUSD', 'crypto', 'Ethereum', true, 120),
  ('SOLUSD', 'crypto', 'Solana', true, 130),
  ('BNBUSD', 'crypto', 'BNB', true, 140),
  ('XRPUSD', 'crypto', 'XRP', true, 150),
  ('ADAUSD', 'crypto', 'Cardano', true, 160),
  ('DOGEUSD', 'crypto', 'Dogecoin', true, 170),
  -- Stocks (8)
  ('AAPL', 'stocks', 'Apple Inc.', true, 210),
  ('MSFT', 'stocks', 'Microsoft Corp.', true, 220),
  ('NVDA', 'stocks', 'NVIDIA Corp.', true, 230),
  ('TSLA', 'stocks', 'Tesla Inc.', true, 240),
  ('AMZN', 'stocks', 'Amazon.com Inc.', true, 250),
  ('GOOGL', 'stocks', 'Alphabet Inc.', true, 260),
  ('META', 'stocks', 'Meta Platforms Inc.', true, 270),
  ('SPY', 'stocks', 'SPDR S&P 500 ETF', true, 280)
on conflict (symbol) do update
set asset_class = excluded.asset_class,
    display_name = excluded.display_name,
    active = excluded.active,
    sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------
-- 4) Wallet RPCs (SECURITY DEFINER, service_role only)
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
  elsif p_ref_type = 'topup' then
    v_entry_type := 'adjustment'; -- debit not expected for topup; keep safe default
  end if;

  -- Serialize per-user wallet mutations.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  -- Idempotency replay.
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

  -- Ensure wallet row exists and lock it.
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
    user_id, amount_credits, balance_after, kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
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

  -- Idempotency replay.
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
    user_id, amount_credits, balance_after, kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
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

-- Lock down function execution: service_role only.
revoke all on function public.debit_wallet(uuid, numeric, text, text, text) from public, anon, authenticated;
revoke all on function public.credit_wallet(uuid, numeric, text, text, text, text) from public, anon, authenticated;
revoke all on function public.debit_feature(uuid, text, text, text, text) from public, anon, authenticated;

grant execute on function public.debit_wallet(uuid, numeric, text, text, text) to service_role;
grant execute on function public.credit_wallet(uuid, numeric, text, text, text, text) to service_role;
grant execute on function public.debit_feature(uuid, text, text, text, text) to service_role;
