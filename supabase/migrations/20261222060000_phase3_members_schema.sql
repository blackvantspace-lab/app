-- Phase 3: members area schema (wallets, ledger, topups, usage, watchlist, saved analysis, processed events)
-- NOTE: No direct client-side balance updates. Wallet balance is managed by trusted server/service-role code only.

-- ----------------------------- wallets -----------------------------
create table if not exists public.wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance_credits numeric(12,2) not null default 0,
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wallets_balance_nonnegative check (balance_credits >= 0)
);

comment on table public.wallets is 'PAYG credit wallet per member. Balance is server-managed only.';

alter table public.wallets enable row level security;

create policy "wallets_select_own"
on public.wallets
for select
to authenticated
using ((select auth.uid()) = user_id);

-- No insert/update/delete policies for authenticated: clients cannot modify balances.

drop trigger if exists wallets_set_updated_at on public.wallets;
create trigger wallets_set_updated_at
before update on public.wallets
for each row
execute function public.handle_profiles_updated_at();

-- Auto-create wallet for new users (runs alongside profile trigger).
create or replace function public.handle_new_user_wallet()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.wallets (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_wallet on auth.users;
create trigger on_auth_user_created_wallet
after insert on auth.users
for each row
execute function public.handle_new_user_wallet();

-- Backfill wallets for existing users (safe).
insert into public.wallets (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- --------------------------- wallet_ledger ---------------------------
create table if not exists public.wallet_ledger (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount_credits numeric(12,2) not null, -- + credit, - debit
  balance_after numeric(12,2),
  kind text not null, -- e.g. topup, usage, adjustment, refund
  ref_type text,
  ref_id text,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.wallet_ledger is 'Immutable credit/debit ledger. Server-managed only.';

create index if not exists wallet_ledger_user_created_idx on public.wallet_ledger (user_id, created_at desc);

alter table public.wallet_ledger enable row level security;

create policy "wallet_ledger_select_own"
on public.wallet_ledger
for select
to authenticated
using ((select auth.uid()) = user_id);

-- No write policies for authenticated.

-- --------------------------- topup_orders ---------------------------
create table if not exists public.topup_orders (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount_money numeric(12,2) not null check (amount_money > 0),
  currency text not null default 'USD',
  credits numeric(12,2) not null check (credits > 0),
  status text not null default 'pending', -- pending, paid, failed, cancelled
  provider text, -- e.g. stripe
  provider_ref text,
  idempotency_key text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint topup_orders_status_check check (status in ('pending','paid','failed','cancelled'))
);

create index if not exists topup_orders_user_created_idx on public.topup_orders (user_id, created_at desc);
create unique index if not exists topup_orders_provider_ref_idx on public.topup_orders (provider, provider_ref) where provider_ref is not null;
create unique index if not exists topup_orders_idempotency_idx on public.topup_orders (user_id, idempotency_key) where idempotency_key is not null;

alter table public.topup_orders enable row level security;

create policy "topup_orders_select_own"
on public.topup_orders
for select
to authenticated
using ((select auth.uid()) = user_id);

-- No client writes. Orders are created/updated by trusted server code.

drop trigger if exists topup_orders_set_updated_at on public.topup_orders;
create trigger topup_orders_set_updated_at
before update on public.topup_orders
for each row
execute function public.handle_profiles_updated_at();

-- ----------------------------- ai_usage -----------------------------
create table if not exists public.ai_usage (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  feature text not null, -- e.g. ai_analyst, signal_scan
  model text,
  credits_used numeric(12,2) not null default 0,
  request_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_user_created_idx on public.ai_usage (user_id, created_at desc);

alter table public.ai_usage enable row level security;

create policy "ai_usage_select_own"
on public.ai_usage
for select
to authenticated
using ((select auth.uid()) = user_id);

-- No client writes.

-- ----------------------------- watchlist -----------------------------
create table if not exists public.watchlist (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  symbol text not null,
  market text,
  notes text,
  created_at timestamptz not null default now(),
  constraint watchlist_symbol_len check (char_length(symbol) between 1 and 32)
);

create unique index if not exists watchlist_user_symbol_idx on public.watchlist (user_id, symbol);
create index if not exists watchlist_user_created_idx on public.watchlist (user_id, created_at desc);

alter table public.watchlist enable row level security;

create policy "watchlist_select_own"
on public.watchlist
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "watchlist_insert_own"
on public.watchlist
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "watchlist_delete_own"
on public.watchlist
for delete
to authenticated
using ((select auth.uid()) = user_id);

-- -------------------------- saved_analysis --------------------------
create table if not exists public.saved_analysis (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  symbol text not null,
  timeframe text not null default '1D',
  signal text,
  score numeric(8,2),
  title text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint saved_analysis_symbol_len check (char_length(symbol) between 1 and 32)
);

create index if not exists saved_analysis_user_created_idx on public.saved_analysis (user_id, created_at desc);

alter table public.saved_analysis enable row level security;

create policy "saved_analysis_select_own"
on public.saved_analysis
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "saved_analysis_insert_own"
on public.saved_analysis
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "saved_analysis_delete_own"
on public.saved_analysis
for delete
to authenticated
using ((select auth.uid()) = user_id);

-- ------------------------- processed_events -------------------------
create table if not exists public.processed_events (
  id bigint primary key generated always as identity,
  provider text not null,
  event_id text not null,
  event_type text,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now(),
  constraint processed_events_unique unique (provider, event_id)
);

comment on table public.processed_events is 'Webhook/event idempotency log. Service-role only.';

alter table public.processed_events enable row level security;
-- No policies: anon/authenticated have no access. Service role bypasses RLS.
