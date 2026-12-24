-- Task: Close free-service leaks & enforce PAYG gating on the member area.
-- Unit: 1 USD = 100 BVcredit (unchanged). All gates debit the 'analisis'
-- (BVsmart Analysis) wallet through debit_feature.
--
-- 1) feature_pricing: add screener_full (5) and terminal_unlock (5).
-- 2) feature_unlocks: paid unlock entitlements (terminal AI Analysis per
--    symbol, 24h), idempotent via unique idempotency_key.
-- 3) RPC unlock_terminal_analysis: balance check + atomic debit + entitlement.
-- 4) wallet_ledger: new entry_type 'feature_debit' so PAYG feature charges are
--    clearly distinguishable in Transaction History.
-- 5) instruments catalog synced to the full 51-symbol universe
--    (11 forex incl. gold + 20 crypto + 20 stocks).

-- =====================================================================
-- A) feature_pricing additions
-- =====================================================================
insert into public.feature_pricing (feature_key, credits_cost, description, active)
values
  ('screener_full',   5,  'Full Market Screener view (balance gate)', true),
  ('terminal_unlock', 5,  'Terminal AI Analysis unlock per symbol (24h)', true)
on conflict (feature_key) do update
set credits_cost = excluded.credits_cost,
    description = excluded.description,
    active = excluded.active,
    updated_at = now();

-- =====================================================================
-- B) feature_unlocks
-- =====================================================================
create table if not exists public.feature_unlocks (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  feature_key text not null,
  scope_key text not null default '',
  expires_at timestamptz not null,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

comment on table public.feature_unlocks is 'Paid feature unlock entitlements (e.g. terminal AI Analysis per symbol). Server-managed; users read own rows only.';

create unique index if not exists feature_unlocks_active_uidx
  on public.feature_unlocks (user_id, feature_key, scope_key);
create index if not exists feature_unlocks_user_expires_idx
  on public.feature_unlocks (user_id, expires_at);

alter table public.feature_unlocks enable row level security;

drop policy if exists "feature_unlocks_select_own" on public.feature_unlocks;
create policy "feature_unlocks_select_own"
on public.feature_unlocks for select to authenticated
using ((select auth.uid()) = user_id);

revoke all on table public.feature_unlocks from anon, authenticated;
grant select on table public.feature_unlocks to authenticated;
grant all on table public.feature_unlocks to service_role;

-- =====================================================================
-- C) wallet_ledger entry_type 'feature_debit'
-- =====================================================================
alter table public.wallet_ledger drop constraint if exists wallet_ledger_entry_type_check;
alter table public.wallet_ledger
  add constraint wallet_ledger_entry_type_check
  check (entry_type in (
    'topup','transfer_in','transfer_out','ai_usage','plugin_fee',
    'trading_pnl','refund','adjustment','withdrawal','affiliate_commission','feature_debit'
  ));

-- =====================================================================
-- D) debit_wallet / credit_wallet: allow 'feature_debit' in the entry list
-- =====================================================================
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
#variable_conflict use_column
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
  if v_entry_type not in ('topup','transfer_in','transfer_out','ai_usage','plugin_fee','trading_pnl','refund','adjustment','withdrawal','affiliate_commission','feature_debit') then
    raise exception 'invalid_entry_type';
  end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  -- BVcredit is non-withdrawable except from the BVsmart Trading Wallet.
  if v_entry_type = 'withdrawal' and p_wallet_type <> 'trading' then
    raise exception 'withdrawals_only_from_trading_wallet';
  end if;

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

  update public.wallets as w set balance_credits = v_new_balance, updated_at = now()
  where w.user_id = p_user_id and w.wallet_type = p_wallet_type;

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
#variable_conflict use_column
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
  if v_entry_type not in ('topup','transfer_in','transfer_out','ai_usage','plugin_fee','trading_pnl','refund','adjustment','withdrawal','affiliate_commission','feature_debit') then
    raise exception 'invalid_entry_type';
  end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  -- Withdrawals are debits; crediting a 'withdrawal' entry is never valid.
  if v_entry_type = 'withdrawal' then
    raise exception 'invalid_entry_type_for_credit';
  end if;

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

  update public.wallets as w set balance_credits = v_new_balance, updated_at = now()
  where w.user_id = p_user_id and w.wallet_type = p_wallet_type;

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

revoke all on function public.debit_wallet(uuid, public.wallet_type, bigint, text, text, text, text) from public, anon;
grant execute on function public.debit_wallet(uuid, public.wallet_type, bigint, text, text, text, text) to authenticated, service_role;
revoke all on function public.credit_wallet(uuid, public.wallet_type, bigint, text, text, text, text) from public, anon, authenticated;
grant execute on function public.credit_wallet(uuid, public.wallet_type, bigint, text, text, text, text) to service_role;

-- =====================================================================
-- E) debit_feature: map PAYG feature charges to entry_type 'feature_debit'
-- =====================================================================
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
  v_entry_type text;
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

  if p_feature_key = 'ai_analyst_message' then
    v_entry_type := 'ai_usage';
  elsif p_feature_key in ('screener_export','save_analysis','terminal_unlock','screener_full') then
    v_entry_type := 'feature_debit';
  else
    v_entry_type := 'adjustment';
  end if;

  select * into r from public.debit_wallet(
    p_user_id, 'analisis', v_price, v_entry_type, p_idempotency_key, p_ref_type, p_ref_id
  );

  -- Affiliate hook: AI usage commissions (idempotent)
  if left(p_feature_key, 3) = 'ai_' then
    perform public.record_affiliate_commission(
      p_user_id,
      'ai_usage',
      coalesce(p_ref_id, p_idempotency_key),
      v_price,
      'aff:ai_usage:' || p_idempotency_key
    );
  end if;

  return query
  select r.ledger_id, r.user_id, 'analisis'::public.wallet_type, r.amount_credits,
         r.balance_after, p_feature_key, r.idempotent_replay;
end;
$$;

revoke all on function public.debit_feature(uuid, text, text, text, text) from public, anon;
grant execute on function public.debit_feature(uuid, text, text, text, text) to authenticated, service_role;

-- =====================================================================
-- F) RPC unlock_terminal_analysis (authenticated own user + service_role)
-- Debits feature_pricing.terminal_unlock (5 BVcredit) from the Analysis
-- wallet and grants a 24h full-engine entitlement for one symbol.
-- Idempotent: an active entitlement returns already_unlocked with no charge;
-- a replayed p_unlock_id never debits twice (ledger idempotency key).
-- =====================================================================
create or replace function public.unlock_terminal_analysis(
  p_user_id uuid,
  p_symbol text,
  p_unlock_id text
)
returns table (
  unlocked boolean,
  already_unlocked boolean,
  balance_after bigint,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_symbol text := upper(btrim(coalesce(p_symbol, '')));
  v_uid text := btrim(coalesce(p_unlock_id, ''));
  v_cost bigint;
  v_key text;
  v_balance bigint;
  v_expires timestamptz := now() + interval '24 hours';
  v_already boolean := false;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if v_symbol = '' then raise exception 'symbol_required'; end if;
  if v_uid = '' then raise exception 'unlock_id_required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':terminal_unlock:' || v_symbol, 0));

  -- Already entitled (no extra charge).
  select true into v_already
  from public.feature_unlocks fu
  where fu.user_id = p_user_id
    and fu.feature_key = 'terminal_unlock'
    and fu.scope_key = v_symbol
    and fu.expires_at > now()
  limit 1;
  if v_already then
    select w.balance_credits into v_balance
    from public.wallets w
    where w.user_id = p_user_id and w.wallet_type = 'analisis';

    select fu.expires_at into v_expires
    from public.feature_unlocks fu
    where fu.user_id = p_user_id
      and fu.feature_key = 'terminal_unlock'
      and fu.scope_key = v_symbol
      and fu.expires_at > now()
    limit 1;

    return query select false, true, coalesce(v_balance, 0), coalesce(v_expires, now() + interval '24 hours');
    return;
  end if;

  select coalesce(fp.credits_cost, 5) into v_cost
  from public.feature_pricing fp
  where fp.feature_key = 'terminal_unlock' and fp.active = true;
  if v_cost is null then v_cost := 5; end if;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'analisis';
  if v_balance is null or v_balance < v_cost then
    raise exception 'insufficient_credits';
  end if;

  -- Debit (idempotent per unlock_id + symbol; replay never double-charges).
  v_key := 'terminal_unlock:' || v_uid || ':' || v_symbol;
  perform public.debit_feature(
    p_user_id, 'terminal_unlock', v_key, 'terminal_unlock', v_symbol
  );

  insert into public.feature_unlocks (user_id, feature_key, scope_key, expires_at, idempotency_key)
  values (p_user_id, 'terminal_unlock', v_symbol, v_expires, v_key)
  on conflict (user_id, feature_key, scope_key) do update
  set expires_at = excluded.expires_at,
      idempotency_key = excluded.idempotency_key;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'analisis';

  return query select true, false, coalesce(v_balance, 0), v_expires;
end;
$$;

revoke all on function public.unlock_terminal_analysis(uuid, text, text) from public, anon, authenticated;
grant execute on function public.unlock_terminal_analysis(uuid, text, text) to authenticated, service_role;

-- =====================================================================
-- G) instruments catalog: sync to the full 51-symbol universe
-- =====================================================================
insert into public.instruments (symbol, asset_class, display_name, active, sort_order)
values
  -- Forex (11 incl. gold)
  ('EURUSD','forex','Euro / US Dollar',true,10),
  ('GBPUSD','forex','British Pound / US Dollar',true,20),
  ('USDJPY','forex','US Dollar / Japanese Yen',true,30),
  ('AUDUSD','forex','Australian Dollar / US Dollar',true,40),
  ('USDCAD','forex','US Dollar / Canadian Dollar',true,50),
  ('USDCHF','forex','US Dollar / Swiss Franc',true,60),
  ('NZDUSD','forex','New Zealand Dollar / US Dollar',true,70),
  ('EURJPY','forex','Euro / Japanese Yen',true,80),
  ('GBPJPY','forex','British Pound / Japanese Yen',true,90),
  ('EURGBP','forex','Euro / British Pound',true,100),
  ('XAUUSD','forex','Gold Spot / US Dollar',true,105),
  -- Crypto (20)
  ('BTCUSD','crypto','Bitcoin',true,110),
  ('ETHUSD','crypto','Ethereum',true,120),
  ('SOLUSD','crypto','Solana',true,130),
  ('BNBUSD','crypto','BNB',true,140),
  ('XRPUSD','crypto','XRP',true,150),
  ('ADAUSD','crypto','Cardano',true,160),
  ('DOGEUSD','crypto','Dogecoin',true,170),
  ('AVAXUSD','crypto','Avalanche',true,180),
  ('LINKUSD','crypto','Chainlink',true,190),
  ('DOTUSD','crypto','Polkadot',true,200),
  ('TRXUSD','crypto','TRON',true,210),
  ('LTCUSD','crypto','Litecoin',true,220),
  ('BCHUSD','crypto','Bitcoin Cash',true,230),
  ('UNIUSD','crypto','Uniswap',true,240),
  ('ATOMUSD','crypto','Cosmos Hub',true,250),
  ('NEARUSD','crypto','NEAR Protocol',true,260),
  ('APTUSD','crypto','Aptos',true,270),
  ('ARBUSD','crypto','Arbitrum',true,280),
  ('OPUSD','crypto','Optimism',true,290),
  ('SUIUSD','crypto','Sui',true,300),
  -- Stocks (20)
  ('AAPL','stocks','Apple Inc.',true,310),
  ('MSFT','stocks','Microsoft Corp.',true,320),
  ('NVDA','stocks','NVIDIA Corp.',true,330),
  ('TSLA','stocks','Tesla Inc.',true,340),
  ('META','stocks','Meta Platforms Inc.',true,350),
  ('GOOGL','stocks','Alphabet Inc.',true,360),
  ('AMZN','stocks','Amazon.com Inc.',true,370),
  ('SPY','stocks','SPDR S&P 500 ETF',true,380),
  ('QQQ','stocks','Invesco QQQ Trust',true,390),
  ('AMD','stocks','Advanced Micro Devices Inc.',true,400),
  ('NFLX','stocks','Netflix Inc.',true,410),
  ('AVGO','stocks','Broadcom Inc.',true,420),
  ('ORCL','stocks','Oracle Corp.',true,430),
  ('CRM','stocks','Salesforce Inc.',true,440),
  ('ADBE','stocks','Adobe Inc.',true,450),
  ('COST','stocks','Costco Wholesale Corp.',true,460),
  ('WMT','stocks','Walmart Inc.',true,470),
  ('JPM','stocks','JPMorgan Chase & Co.',true,480),
  ('V','stocks','Visa Inc.',true,490),
  ('PLTR','stocks','Palantir Technologies Inc.',true,500)
on conflict (symbol) do update
set asset_class = excluded.asset_class,
    display_name = excluded.display_name,
    active = excluded.active,
    sort_order = excluded.sort_order;