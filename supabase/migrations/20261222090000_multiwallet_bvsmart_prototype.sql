-- Phase 6: Multi-wallet BVS Mart prototype (BVsmart Analisis / Plug-in / Trading)
-- Unit: 1 USD = 100 BVcredit (1 BVcredit = $0.01)
-- No real payments, no real AI billing, no live broker orders.

-- =====================================================================
-- A) Multi-bucket wallets
-- =====================================================================
do $$
begin
  if not exists (
    select 1 from pg_type
    where typname = 'wallet_type' and typnamespace = 'public'::regnamespace
  ) then
    create type public.wallet_type as enum ('main', 'analisis', 'plugin', 'trading');
  end if;
end $$;

alter table public.wallets drop constraint if exists wallets_balance_nonnegative;
alter table public.wallets drop constraint if exists wallets_pkey;

alter table public.wallets
  add column if not exists wallet_type public.wallet_type not null default 'main';

alter table public.wallets
  alter column balance_credits type bigint using round(balance_credits)::bigint;

alter table public.wallets add constraint wallets_pkey primary key (user_id, wallet_type);
alter table public.wallets
  add constraint wallets_balance_nonnegative check (balance_credits >= 0);

comment on table public.wallets is 'Multi-bucket BVcredit wallets per member (main/analisis/plugin/trading). Server-managed only.';

-- Ensure all 4 buckets exist for every existing user.
insert into public.wallets (user_id, wallet_type, balance_credits)
select u.id, t, 0
from auth.users u
cross join unnest(enum_range(null::public.wallet_type)) as t
on conflict (user_id, wallet_type) do nothing;

-- Auto-create 4 wallets for new users.
create or replace function public.handle_new_user_wallet()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.wallets (user_id, wallet_type, balance_credits)
  select new.id, t, 0
  from unnest(enum_range(null::public.wallet_type)) as t
  on conflict (user_id, wallet_type) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_wallet on auth.users;
create trigger on_auth_user_created_wallet
after insert on auth.users
for each row
execute function public.handle_new_user_wallet();

-- =====================================================================
-- wallet_ledger: wallet_type, counterparty_wallet, bigint amounts, entry_type set
-- =====================================================================
alter table public.wallet_ledger
  add column if not exists wallet_type public.wallet_type not null default 'main',
  add column if not exists counterparty_wallet public.wallet_type;

alter table public.wallet_ledger
  alter column amount_credits type bigint using round(amount_credits)::bigint,
  alter column balance_after type bigint using round(balance_after)::bigint;

alter table public.wallet_ledger drop constraint if exists wallet_ledger_entry_type_check;
alter table public.wallet_ledger
  add constraint wallet_ledger_entry_type_check
  check (entry_type in (
    'topup','transfer_in','transfer_out','ai_usage','plugin_fee',
    'trading_pnl','refund','adjustment','withdrawal'
  ));

create index if not exists wallet_ledger_user_wallet_created_idx
  on public.wallet_ledger (user_id, wallet_type, created_at desc);

comment on table public.wallet_ledger is 'Immutable multi-wallet ledger in BVcredit. Server-managed only.';

-- =====================================================================
-- wallet_transfers
-- =====================================================================
create table if not exists public.wallet_transfers (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  from_wallet public.wallet_type not null,
  to_wallet public.wallet_type not null,
  amount bigint not null check (amount >= 1),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  constraint wallet_transfers_distinct_wallets check (from_wallet <> to_wallet),
  constraint wallet_transfers_user_idem_unique unique (user_id, idempotency_key)
);

create index if not exists wallet_transfers_user_created_idx
  on public.wallet_transfers (user_id, created_at desc);

alter table public.wallet_transfers enable row level security;
drop policy if exists "wallet_transfers_select_own" on public.wallet_transfers;
create policy "wallet_transfers_select_own"
on public.wallet_transfers for select to authenticated
using ((select auth.uid()) = user_id);

-- =====================================================================
-- topup_orders: credits_amount + legacy column relaxing
-- =====================================================================
alter table public.topup_orders
  add column if not exists credits_amount bigint;
update public.topup_orders
set credits_amount = coalesce(credits_amount, round(coalesce(usd_amount, amount_money) * 100)::bigint)
where credits_amount is null;
alter table public.topup_orders
  alter column amount_money drop not null,
  alter column credits drop not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'topup_orders_credits_amount_check'
      and conrelid = 'public.topup_orders'::regclass
  ) then
    alter table public.topup_orders
      add constraint topup_orders_credits_amount_check
      check (credits_amount is null or credits_amount > 0);
  end if;
end $$;

-- =====================================================================
-- profiles: role + column-level write hardening (role is server-managed)
-- =====================================================================
alter table public.profiles
  add column if not exists role text not null default 'user';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_role_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('user','admin'));
  end if;
end $$;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant insert (id, full_name, default_data_mode) on table public.profiles to authenticated;
grant update (full_name, default_data_mode) on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

-- =====================================================================
-- feature_pricing & instruments (ensure exist; public read)
-- =====================================================================
create table if not exists public.feature_pricing (
  feature_key text primary key,
  credits_cost bigint not null check (credits_cost > 0),
  description text,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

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

create table if not exists public.instruments (
  symbol text primary key,
  asset_class text not null check (asset_class in ('forex','crypto','stocks')),
  display_name text not null,
  active boolean not null default true,
  sort_order int not null default 0
);

insert into public.instruments (symbol, asset_class, display_name, active, sort_order)
values
  ('EURUSD','forex','Euro / US Dollar',true,10),
  ('GBPUSD','forex','British Pound / US Dollar',true,20),
  ('USDJPY','forex','US Dollar / Japanese Yen',true,30),
  ('AUDUSD','forex','Australian Dollar / US Dollar',true,40),
  ('USDCAD','forex','US Dollar / Canadian Dollar',true,50),
  ('XAUUSD','forex','Gold Spot / US Dollar',true,60),
  ('BTCUSD','crypto','Bitcoin',true,110),
  ('ETHUSD','crypto','Ethereum',true,120),
  ('SOLUSD','crypto','Solana',true,130),
  ('BNBUSD','crypto','BNB',true,140),
  ('XRPUSD','crypto','XRP',true,150),
  ('AAPL','stocks','Apple Inc.',true,210),
  ('MSFT','stocks','Microsoft Corp.',true,220),
  ('NVDA','stocks','NVIDIA Corp.',true,230),
  ('TSLA','stocks','Tesla Inc.',true,240),
  ('META','stocks','Meta Platforms Inc.',true,250),
  ('GOOGL','stocks','Alphabet Inc.',true,260),
  ('AMZN','stocks','Amazon.com Inc.',true,270),
  ('SPY','stocks','SPDR S&P 500 ETF',true,280),
  ('QQQ','stocks','Invesco QQQ Trust',true,290),
  ('AMD','stocks','Advanced Micro Devices Inc.',true,300),
  ('NFLX','stocks','Netflix Inc.',true,310)
on conflict (symbol) do update
set asset_class = excluded.asset_class,
    display_name = excluded.display_name,
    active = excluded.active,
    sort_order = excluded.sort_order;

-- =====================================================================
-- ai_usage: bigint credits + ledger link
-- =====================================================================
alter table public.ai_usage
  alter column credits_used type bigint using round(credits_used)::bigint,
  add column if not exists ledger_id bigint references public.wallet_ledger (id) on delete set null;

create index if not exists ai_usage_ledger_idx on public.ai_usage (ledger_id) where ledger_id is not null;

-- =====================================================================
-- E) BVsmart Plug-in prototype tables
-- =====================================================================
create table if not exists public.broker_connections (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  account_id text not null,
  api_key_enc text,
  api_secret_enc text,
  mode text not null default 'demo' check (mode in ('demo','live')),
  status text not null default 'pending' check (status in ('pending','active','paused','revoked')),
  last_sync_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists broker_connections_user_created_idx
  on public.broker_connections (user_id, created_at desc);

create table if not exists public.plugin_sessions (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  connection_id bigint references public.broker_connections (id) on delete cascade,
  strategy text not null default 'bvsmart_default',
  risk_pct numeric(5,2) not null default 1 check (risk_pct > 0 and risk_pct <= 100),
  status text not null default 'active' check (status in ('active','paused')),
  created_at timestamptz not null default now()
);

create index if not exists plugin_sessions_user_created_idx
  on public.plugin_sessions (user_id, created_at desc);

create table if not exists public.broker_trades (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  connection_id bigint references public.broker_connections (id) on delete set null,
  symbol text not null,
  side text not null check (side in ('buy','sell')),
  qty numeric(18,6) not null check (qty > 0),
  entry_price numeric(18,6) not null check (entry_price >= 0),
  exit_price numeric(18,6) check (exit_price >= 0),
  gross_pnl_usd numeric(14,2) not null default 0,
  broker_fee_usd numeric(14,2) not null default 0,
  net_pnl_usd numeric(14,2) not null default 0,
  net_pnl_credits bigint not null default 0,
  fee_rate numeric(6,4) not null default 0.30,
  fee_credits bigint not null default 0,
  status text not null default 'open' check (status in ('open','closed')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create index if not exists broker_trades_user_opened_idx
  on public.broker_trades (user_id, opened_at desc);

create table if not exists public.profit_fees (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  trade_id bigint references public.broker_trades (id) on delete set null,
  net_profit_credits bigint not null,
  fee_rate numeric(6,4) not null default 0.30,
  fee_credits bigint not null default 0,
  status text not null default 'pending' check (status in ('pending','paid','insufficient','waived')),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  constraint profit_fees_idempotency_unique unique (idempotency_key)
);

create index if not exists profit_fees_user_created_idx
  on public.profit_fees (user_id, created_at desc);

-- =====================================================================
-- F) BVsmart Trading (managed) prototype tables
-- =====================================================================
create table if not exists public.managed_accounts (
  id bigint primary key generated always as identity,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  principal_credits bigint not null default 0 check (principal_credits >= 0),
  platform_share_pct numeric(5,2) not null default 30 check (platform_share_pct >= 0 and platform_share_pct <= 100),
  status text not null default 'active' check (status in ('active','closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.managed_pnl_entries (
  id bigint primary key generated always as identity,
  account_id bigint not null references public.managed_accounts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  period_label text not null,
  gross_pnl_usd numeric(14,2) not null default 0,
  platform_share_pct numeric(5,2) not null default 30,
  platform_fee_usd numeric(14,2) not null default 0,
  net_pnl_usd numeric(14,2) not null default 0,
  net_pnl_credits bigint not null default 0,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create index if not exists managed_pnl_entries_user_created_idx
  on public.managed_pnl_entries (user_id, created_at desc);

create table if not exists public.managed_withdrawals (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount_credits bigint not null check (amount_credits >= 1),
  status text not null default 'pending' check (status in ('pending','paid','rejected')),
  ref text,
  processed_by uuid,
  processed_at timestamptz,
  idempotency_key text,
  created_at timestamptz not null default now()
);

create unique index if not exists managed_withdrawals_user_idem_uidx
  on public.managed_withdrawals (user_id, idempotency_key)
  where idempotency_key is not null;
create index if not exists managed_withdrawals_user_created_idx
  on public.managed_withdrawals (user_id, created_at desc);

create table if not exists public.admin_audit_log (
  id bigint primary key generated always as identity,
  admin_id uuid,
  action text not null,
  target_type text,
  target_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx
  on public.admin_audit_log (created_at desc);

-- Main-wallet withdrawal requests (prototype, admin processed manually)
create table if not exists public.withdrawal_requests (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  wallet_type public.wallet_type not null default 'main',
  amount_credits bigint not null check (amount_credits >= 1),
  status text not null default 'pending' check (status in ('pending','paid','rejected')),
  ref text,
  processed_by uuid,
  processed_at timestamptz,
  idempotency_key text,
  created_at timestamptz not null default now()
);

create unique index if not exists withdrawal_requests_user_idem_uidx
  on public.withdrawal_requests (user_id, idempotency_key)
  where idempotency_key is not null;
create index if not exists withdrawal_requests_user_created_idx
  on public.withdrawal_requests (user_id, created_at desc);

-- =====================================================================
-- G) RLS + table grants
-- =====================================================================
-- Existing user-data tables: SELECT own only; no direct client writes.
revoke all on table public.wallets, public.wallet_ledger, public.topup_orders,
  public.ai_usage, public.processed_events, public.wallet_transfers
  from anon;
revoke insert, update, delete on table public.wallets, public.wallet_ledger,
  public.topup_orders, public.ai_usage, public.processed_events, public.wallet_transfers
  from authenticated;
grant select on table public.wallets, public.wallet_ledger, public.topup_orders,
  public.ai_usage, public.wallet_transfers
  to authenticated;
grant all on table public.wallets, public.wallet_ledger, public.topup_orders,
  public.ai_usage, public.processed_events, public.wallet_transfers
  to service_role;

-- watchlist & saved_analysis keep own-row CRUD (existing policies), never anon.
revoke all on table public.watchlist, public.saved_analysis from anon;
grant all on table public.watchlist, public.saved_analysis to service_role;

-- Public-read catalogs.
revoke all on table public.feature_pricing, public.instruments from anon, authenticated;
grant select on table public.feature_pricing, public.instruments to anon, authenticated;
grant all on table public.feature_pricing, public.instruments to service_role;

-- New user tables: RLS ON + SELECT own only.
alter table public.broker_connections enable row level security;
alter table public.plugin_sessions enable row level security;
alter table public.broker_trades enable row level security;
alter table public.profit_fees enable row level security;
alter table public.managed_accounts enable row level security;
alter table public.managed_pnl_entries enable row level security;
alter table public.managed_withdrawals enable row level security;
alter table public.withdrawal_requests enable row level security;
alter table public.admin_audit_log enable row level security;

drop policy if exists "broker_connections_select_own" on public.broker_connections;
create policy "broker_connections_select_own"
on public.broker_connections for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "plugin_sessions_select_own" on public.plugin_sessions;
create policy "plugin_sessions_select_own"
on public.plugin_sessions for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "broker_trades_select_own" on public.broker_trades;
create policy "broker_trades_select_own"
on public.broker_trades for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "profit_fees_select_own" on public.profit_fees;
create policy "profit_fees_select_own"
on public.profit_fees for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "managed_accounts_select_own" on public.managed_accounts;
create policy "managed_accounts_select_own"
on public.managed_accounts for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "managed_pnl_entries_select_own" on public.managed_pnl_entries;
create policy "managed_pnl_entries_select_own"
on public.managed_pnl_entries for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "managed_withdrawals_select_own" on public.managed_withdrawals;
create policy "managed_withdrawals_select_own"
on public.managed_withdrawals for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "withdrawal_requests_select_own" on public.withdrawal_requests;
create policy "withdrawal_requests_select_own"
on public.withdrawal_requests for select to authenticated
using ((select auth.uid()) = user_id);

-- admin_audit_log: no anon/authenticated access (service_role only, no policy).

revoke all on table public.broker_connections, public.plugin_sessions,
  public.broker_trades, public.profit_fees, public.managed_accounts,
  public.managed_pnl_entries, public.managed_withdrawals, public.withdrawal_requests,
  public.admin_audit_log
  from anon, authenticated;

-- broker_connections: never expose encrypted credential columns to clients.
grant select (id, user_id, provider, account_id, mode, status, last_sync_at, created_at)
  on table public.broker_connections to authenticated;
grant select on table public.plugin_sessions, public.broker_trades, public.profit_fees,
  public.managed_accounts, public.managed_pnl_entries, public.managed_withdrawals,
  public.withdrawal_requests
  to authenticated;

grant all on table public.broker_connections, public.plugin_sessions,
  public.broker_trades, public.profit_fees, public.managed_accounts,
  public.managed_pnl_entries, public.managed_withdrawals, public.withdrawal_requests,
  public.admin_audit_log
  to service_role;

grant usage, select on all sequences in schema public to service_role;

-- =====================================================================
-- RPCs (SECURITY DEFINER, atomic, idempotent)
-- =====================================================================
drop function if exists public.refund_ai_debit(text);
drop function if exists public.charge_plugin_fee(uuid, bigint, bigint, text);
drop function if exists public.debit_feature(uuid, text, text, text, text);
drop function if exists public.transfer_between_wallets(uuid, public.wallet_type, public.wallet_type, bigint, text);
drop function if exists public.debit_wallet(uuid, public.wallet_type, bigint, text, text, text, text);
drop function if exists public.debit_wallet(uuid, numeric, text, text, text);
drop function if exists public.credit_wallet(uuid, public.wallet_type, bigint, text, text, text, text);
drop function if exists public.credit_wallet(uuid, numeric, text, text, text, text);
drop function if exists public.create_topup_order(uuid, text, numeric, text);
drop function if exists public.submit_topup_proof(bigint, text, text);
drop function if exists public.request_withdrawal(uuid, bigint, text);
drop function if exists public.request_managed_withdrawal(uuid, bigint, text);
drop function if exists public.record_ai_usage(uuid, text, text, text, text, text, bigint, bigint, jsonb);

-- 1) transfer_between_wallets (authenticated own user + service_role)
create or replace function public.transfer_between_wallets(
  p_user_id uuid,
  p_from public.wallet_type,
  p_to public.wallet_type,
  p_amount bigint,
  p_idempotency_key text
)
returns table (
  transfer_id bigint,
  from_balance bigint,
  to_balance bigint,
  idempotent_replay boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.wallet_transfers%rowtype;
  v_from_balance bigint;
  v_to_balance bigint;
  v_transfer_id bigint;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_from is null or p_to is null then raise exception 'wallet_type_required'; end if;
  if p_from = p_to then raise exception 'same_wallet_not_allowed'; end if;
  if p_amount is null or p_amount < 1 then raise exception 'minimum_transfer_is_1_credit'; end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || v_key, 0));

  select * into v_existing
  from public.wallet_transfers wt
  where wt.user_id = p_user_id and wt.idempotency_key = v_key
  limit 1;
  if found then
    select w.balance_credits into v_from_balance from public.wallets w
      where w.user_id = p_user_id and w.wallet_type = p_from;
    select w.balance_credits into v_to_balance from public.wallets w
      where w.user_id = p_user_id and w.wallet_type = p_to;
    return query select v_existing.id, coalesce(v_from_balance, 0), coalesce(v_to_balance, 0), true;
    return;
  end if;

  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, p_from, 0) on conflict (user_id, wallet_type) do nothing;
  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, p_to, 0) on conflict (user_id, wallet_type) do nothing;

  select w.balance_credits into v_from_balance from public.wallets w
    where w.user_id = p_user_id and w.wallet_type = p_from for update;
  select w.balance_credits into v_to_balance from public.wallets w
    where w.user_id = p_user_id and w.wallet_type = p_to for update;

  if v_from_balance < p_amount then raise exception 'insufficient_credits'; end if;

  v_from_balance := v_from_balance - p_amount;
  v_to_balance := v_to_balance + p_amount;

  update public.wallets set balance_credits = v_from_balance, updated_at = now()
    where user_id = p_user_id and wallet_type = p_from;
  update public.wallets set balance_credits = v_to_balance, updated_at = now()
    where user_id = p_user_id and wallet_type = p_to;

  insert into public.wallet_transfers (user_id, from_wallet, to_wallet, amount, idempotency_key)
  values (p_user_id, p_from, p_to, p_amount, v_key)
  returning id into v_transfer_id;

  insert into public.wallet_ledger (
    user_id, wallet_type, counterparty_wallet, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) values
    (p_user_id, p_from, p_to, -p_amount, v_from_balance,
     'transfer_out', 'transfer_out', 'wallet_transfer', v_transfer_id::text,
     v_key || ':out', 'Transfer to ' || p_to::text,
     jsonb_build_object('transfer_id', v_transfer_id, 'to_wallet', p_to::text)),
    (p_user_id, p_to, p_from, p_amount, v_to_balance,
     'transfer_in', 'transfer_in', 'wallet_transfer', v_transfer_id::text,
     v_key || ':in', 'Transfer from ' || p_from::text,
     jsonb_build_object('transfer_id', v_transfer_id, 'from_wallet', p_from::text));

  return query select v_transfer_id, v_from_balance, v_to_balance, false;
end;
$$;

-- 2) debit_wallet (authenticated own user + service_role)
create or replace function public.debit_wallet(
  p_user_id uuid,
  p_wallet_type public.wallet_type,
  p_amount bigint,
  p_entry_type text,
  p_idempotency_key text,
  p_ref_type text default null,
  p_ref_id text default null
)
returns table (
  ledger_id bigint,
  user_id uuid,
  wallet_type public.wallet_type,
  amount_credits bigint,
  balance_after bigint,
  idempotent_replay boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.wallet_ledger%rowtype;
  v_balance bigint;
  v_new_balance bigint;
  v_ledger_id bigint;
  v_entry_type text := lower(btrim(coalesce(p_entry_type, '')));
  v_key text := btrim(coalesce(p_idempotency_key, ''));
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_wallet_type is null then raise exception 'wallet_type_required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'amount_must_be_positive'; end if;
  if v_entry_type not in ('topup','transfer_in','transfer_out','ai_usage','plugin_fee','trading_pnl','refund','adjustment','withdrawal') then
    raise exception 'invalid_entry_type';
  end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || v_key, 0));

  select * into v_existing from public.wallet_ledger wl
  where wl.user_id = p_user_id and wl.idempotency_key = v_key
  limit 1;
  if found then
    return query select v_existing.id, v_existing.user_id, v_existing.wallet_type,
      v_existing.amount_credits, v_existing.balance_after, true;
    return;
  end if;

  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, p_wallet_type, 0) on conflict (user_id, wallet_type) do nothing;

  select w.balance_credits into v_balance from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = p_wallet_type for update;

  if v_balance < p_amount then raise exception 'insufficient_credits'; end if;
  v_new_balance := v_balance - p_amount;

  update public.wallets set balance_credits = v_new_balance, updated_at = now()
  where user_id = p_user_id and wallet_type = p_wallet_type;

  insert into public.wallet_ledger (
    user_id, wallet_type, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) values (
    p_user_id, p_wallet_type, -p_amount, v_new_balance,
    v_entry_type, v_entry_type, p_ref_type, p_ref_id, v_key,
    case when p_ref_type is not null then 'Debit: ' || p_ref_type else 'Debit' end,
    jsonb_build_object('source', 'debit_wallet')
  ) returning id into v_ledger_id;

  return query select v_ledger_id, p_user_id, p_wallet_type, (-p_amount)::bigint, v_new_balance, false;
end;
$$;

-- 3) credit_wallet (service_role only: top-up admin, refunds, admin PnL)
create or replace function public.credit_wallet(
  p_user_id uuid,
  p_wallet_type public.wallet_type,
  p_amount bigint,
  p_entry_type text,
  p_idempotency_key text,
  p_ref_type text default null,
  p_ref_id text default null
)
returns table (
  ledger_id bigint,
  user_id uuid,
  wallet_type public.wallet_type,
  amount_credits bigint,
  balance_after bigint,
  idempotent_replay boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.wallet_ledger%rowtype;
  v_balance bigint;
  v_new_balance bigint;
  v_ledger_id bigint;
  v_entry_type text := lower(btrim(coalesce(p_entry_type, '')));
  v_key text := btrim(coalesce(p_idempotency_key, ''));
begin
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_wallet_type is null then raise exception 'wallet_type_required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'amount_must_be_positive'; end if;
  if v_entry_type not in ('topup','transfer_in','transfer_out','ai_usage','plugin_fee','trading_pnl','refund','adjustment','withdrawal') then
    raise exception 'invalid_entry_type';
  end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || v_key, 0));

  select * into v_existing from public.wallet_ledger wl
  where wl.user_id = p_user_id and wl.idempotency_key = v_key
  limit 1;
  if found then
    return query select v_existing.id, v_existing.user_id, v_existing.wallet_type,
      v_existing.amount_credits, v_existing.balance_after, true;
    return;
  end if;

  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, p_wallet_type, 0) on conflict (user_id, wallet_type) do nothing;

  select w.balance_credits into v_balance from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = p_wallet_type for update;

  v_new_balance := v_balance + p_amount;

  update public.wallets set balance_credits = v_new_balance, updated_at = now()
  where user_id = p_user_id and wallet_type = p_wallet_type;

  insert into public.wallet_ledger (
    user_id, wallet_type, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) values (
    p_user_id, p_wallet_type, p_amount, v_new_balance,
    v_entry_type, v_entry_type, p_ref_type, p_ref_id, v_key,
    case when p_ref_type is not null then 'Credit: ' || p_ref_type else 'Credit' end,
    jsonb_build_object('source', 'credit_wallet')
  ) returning id into v_ledger_id;

  return query select v_ledger_id, p_user_id, p_wallet_type, p_amount, v_new_balance, false;
end;
$$;

revoke all on function public.credit_wallet(uuid, public.wallet_type, bigint, text, text, text, text) from public, anon, authenticated;
grant execute on function public.credit_wallet(uuid, public.wallet_type, bigint, text, text, text, text) to service_role;

-- 4) debit_feature (authenticated own user + service_role)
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
  wallet_type public.wallet_type,
  amount_credits bigint,
  balance_after bigint,
  feature_key text,
  idempotent_replay boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_price bigint;
  v_entry_type text := 'ai_usage';
  v_ledger_id bigint;
  r record;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'not_authorized';
  end if;
  if p_feature_key is null or btrim(p_feature_key) = '' then raise exception 'feature_key_required'; end if;
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then raise exception 'idempotency_key_required'; end if;

  select fp.credits_cost into v_price
  from public.feature_pricing fp
  where fp.feature_key = p_feature_key and fp.active = true;
  if v_price is null then raise exception 'feature_not_found_or_inactive'; end if;

  if p_feature_key <> 'ai_analyst_message' then v_entry_type := 'adjustment'; end if;

  select * into r from public.debit_wallet(
    p_user_id, 'analisis', v_price, v_entry_type, p_idempotency_key, p_ref_type, p_ref_id
  );
  return query
  select r.ledger_id, r.user_id, 'analisis'::public.wallet_type, r.amount_credits,
         r.balance_after, p_feature_key, r.idempotent_replay;
end;
$$;

-- 5) charge_plugin_fee (service_role only)
create or replace function public.charge_plugin_fee(
  p_user_id uuid,
  p_trade_id bigint,
  p_net_profit_credits bigint,
  p_idempotency_key text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fee bigint;
  v_balance bigint;
  v_fee_id bigint;
  v_status text;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
begin
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_net_profit_credits is null or p_net_profit_credits <= 0 then raise exception 'invalid_net_profit'; end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || v_key, 0));

  select pf.id, pf.status into v_fee_id, v_status
  from public.profit_fees pf
  where pf.idempotency_key = v_key
  limit 1;
  if v_fee_id is not null then
    return v_status = 'paid';
  end if;

  v_fee := floor(p_net_profit_credits * 0.30);

  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, 'plugin', 0)
  on conflict (user_id, wallet_type) do nothing;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'plugin'
  for update;

  if v_balance is null or v_balance < v_fee then
    insert into public.profit_fees (user_id, trade_id, net_profit_credits, fee_rate, fee_credits, status, idempotency_key)
    values (p_user_id, p_trade_id, p_net_profit_credits, 0.30, v_fee, 'insufficient', v_key);
    return false;
  end if;

  v_balance := v_balance - v_fee;

  update public.wallets
  set balance_credits = v_balance, updated_at = now()
  where user_id = p_user_id and wallet_type = 'plugin';

  insert into public.profit_fees (user_id, trade_id, net_profit_credits, fee_rate, fee_credits, status, idempotency_key)
  values (p_user_id, p_trade_id, p_net_profit_credits, 0.30, v_fee, 'paid', v_key)
  returning id into v_fee_id;

  insert into public.wallet_ledger (
    user_id, wallet_type, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) values (
    p_user_id, 'plugin', -v_fee, v_balance,
    'plugin_fee', 'plugin_fee', 'broker_trade', p_trade_id::text, v_key,
    'Plugin profit fee (30%)',
    jsonb_build_object('source', 'charge_plugin_fee', 'fee_id', v_fee_id, 'net_profit_credits', p_net_profit_credits)
  );

  return true;
end;
$$;

revoke all on function public.debit_feature(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.debit_feature(uuid, text, text, text, text) to authenticated, service_role;
revoke all on function public.charge_plugin_fee(uuid, bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.charge_plugin_fee(uuid, bigint, bigint, text) to service_role;

-- Helper: create topup order (pending) with method/credits_amount from usd_amount
create or replace function public.create_topup_order(
  p_user_id uuid,
  p_method text,
  p_usd_amount numeric,
  p_provider text default null
)
returns table (id bigint, credits bigint, status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_credits bigint;
  v_id bigint;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then raise exception 'not_authorized'; end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_method not in ('crypto','manual') then raise exception 'invalid_method'; end if;
  if p_usd_amount is null or p_usd_amount <= 0 then raise exception 'invalid_usd_amount'; end if;

  v_credits := round(p_usd_amount * 100)::bigint;

  insert into public.topup_orders (user_id, method, usd_amount, credits_amount, provider, status, credits)
  values (p_user_id, p_method, p_usd_amount, v_credits, p_provider, 'pending', v_credits::numeric)
  returning id into v_id;

  return query select v_id, v_credits, 'pending';
end;
$$;

revoke all on function public.create_topup_order(uuid, text, numeric, text) from public, anon, authenticated;
grant execute on function public.create_topup_order(uuid, text, numeric, text) to authenticated, service_role;

-- Helper: submit topup proof (manual) -> pending_verification
create or replace function public.submit_topup_proof(
  p_order_id bigint,
  p_proof_url text,
  p_payment_ref text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_order_id is null then raise exception 'order_id_required'; end if;
  if p_proof_url is null or btrim(p_proof_url) = '' then raise exception 'proof_url_required'; end if;
  if auth.uid() is not null and not exists (
    select 1 from public.topup_orders o where o.id = p_order_id and o.user_id = auth.uid()
  ) then
    raise exception 'not_authorized';
  end if;
  update public.topup_orders
  set status = 'pending_verification',
      proof_url = p_proof_url,
      payment_ref = p_payment_ref,
      verified_by = null,
      verified_at = null,
      updated_at = now()
  where id = p_order_id
    and status = 'pending';
  return found;
end;
$$;

revoke all on function public.submit_topup_proof(bigint, text, text) from public, anon, authenticated;
grant execute on function public.submit_topup_proof(bigint, text, text) to authenticated, service_role;

-- Helper: request withdrawal from main wallet (prototype; admin processes)
create or replace function public.request_withdrawal(
  p_user_id uuid,
  p_amount bigint,
  p_ref text default null
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
  v_balance bigint;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then raise exception 'not_authorized'; end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_amount is null or p_amount < 1 then raise exception 'invalid_amount'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':withdrawal:' || coalesce(p_ref, ''), 0));

  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, 'main', 0)
  on conflict (user_id, wallet_type) do nothing;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'main'
  for update;

  if v_balance is null or v_balance < p_amount then raise exception 'insufficient_credits'; end if;

  insert into public.withdrawal_requests (user_id, wallet_type, amount_credits, ref, idempotency_key)
  values (p_user_id, 'main', p_amount, p_ref,
          case when p_ref is not null then 'withdrawal:' || p_ref else null end)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.request_withdrawal(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.request_withdrawal(uuid, bigint, text) to authenticated, service_role;

-- record_ai_usage (service_role)
create or replace function public.record_ai_usage(
  p_user_id uuid,
  p_feature text,
  p_model text,
  p_data_mode text,
  p_request_id text,
  p_ledger_id bigint,
  p_amount bigint,
  p_ref_type text default null,
  p_ref_id text default null
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  insert into public.ai_usage (user_id, feature, model, data_mode, request_id, ledger_id, credits_used, request_meta)
  values (p_user_id, p_feature, p_model, p_data_mode, p_request_id, p_ledger_id, p_amount,
          jsonb_build_object('ref_type', p_ref_type, 'ref_id', p_ref_id))
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.record_ai_usage(uuid, text, text, text, text, bigint, bigint, text, text) from public, anon, authenticated;
grant execute on function public.record_ai_usage(uuid, text, text, text, text, bigint, bigint, text, text) to service_role;
