-- Hybrid pricing for BVsmart Plug-in: activation + per-trade + 15% profit share.
-- All fees in BVcredit from the BVsmart Plug-in Wallet.
--
-- 1) Session activation: plug_in_activation_bv_per_week (default 50)
-- 2) Per automated trade: plug_in_per_trade_bv (default 5)
-- 3) Profit share bonus: plug_in_profit_share_pct × net_profit (default 15%, only when profitable)
--
-- Existing rules kept: min balance 500 BVcredit to start; auto-pause below 300 BVcredit.

-- =====================================================================
-- A) platform_settings: add hybrid pricing columns
-- =====================================================================
alter table public.platform_settings
  add column if not exists plug_in_activation_bv_per_week bigint not null default 50,
  add column if not exists plug_in_per_trade_bv bigint not null default 5,
  add column if not exists plug_in_profit_share_pct numeric(5,2) not null default 15.00
  check (plug_in_profit_share_pct >= 0 and plug_in_profit_share_pct <= 100);

-- Align existing profit-share default to the new 15% hybrid model.
update public.platform_settings
set plug_in_profit_share_pct = 15.00
where id = 1;

-- =====================================================================
-- B) wallet_ledger: extend entry_type check for new fee types
-- =====================================================================
alter table public.wallet_ledger drop constraint if exists wallet_ledger_entry_type_check;

-- Normalize any legacy entry_type values (including NULL) to a valid type
-- so the new check constraint can be added without violating existing rows.
update public.wallet_ledger
set entry_type = 'adjustment'
where entry_type is null
   or entry_type not in (
     'topup','transfer_in','transfer_out','ai_usage','plugin_fee','per_trade',
     'activation','profit_share','trading_pnl','refund','adjustment','withdrawal',
     'affiliate_commission'
   );

alter table public.wallet_ledger
  add constraint wallet_ledger_entry_type_check
  check (entry_type in (
    'topup','transfer_in','transfer_out','ai_usage','plugin_fee','per_trade','activation','profit_share',
    'trading_pnl','refund','adjustment','withdrawal','affiliate_commission'
  ));

-- =====================================================================
-- C) plugin_fees: audit trail for activation / per_trade / profit_share
-- =====================================================================
create table if not exists public.plugin_fees (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users (id) on delete cascade,
  trade_id bigint references public.broker_trades (id) on delete set null,
  fee_type text not null check (fee_type in ('activation','per_trade','profit_share')),
  amount_credits bigint not null check (amount_credits > 0),
  status text not null default 'pending' check (status in ('pending','paid','insufficient','waived')),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  constraint plugin_fees_idempotency_unique unique (idempotency_key)
);

create index if not exists plugin_fees_user_created_idx
  on public.plugin_fees (user_id, created_at desc);
create index if not exists plugin_fees_fee_type_idx
  on public.plugin_fees (fee_type);

alter table public.plugin_fees enable row level security;

drop policy if exists "plugin_fees_select_own" on public.plugin_fees;
create policy "plugin_fees_select_own"
on public.plugin_fees for select to authenticated
using ((select auth.uid()) = user_id);

revoke all on table public.plugin_fees from anon, authenticated;
grant select on table public.plugin_fees to authenticated;
grant all on table public.plugin_fees to service_role;

-- =====================================================================
-- D) charge_plugin_fee: per-trade fee + profit share (settings-driven)
-- =====================================================================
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
  v_per_trade_fee bigint;
  v_profit_share_fee bigint;
  v_total_fee bigint;
  v_balance bigint;
  v_rate numeric(6,4);
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_fee_id bigint;
begin
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  -- Idempotency: replay of the same key returns the previous outcome.
  select id into v_fee_id
  from public.plugin_fees
  where idempotency_key = v_key
  limit 1;
  if v_fee_id is not null then
    return true;
  end if;

  -- Read settings-driven rates.
  select coalesce(ps.plug_in_per_trade_bv, 5) into v_per_trade_fee
  from public.platform_settings ps where ps.id = 1;

  select coalesce(ps.plug_in_profit_share_pct, 15.0) / 100.0 into v_rate
  from public.platform_settings ps where ps.id = 1;

  -- Per-trade fee: charged on every automated trade.
  v_total_fee := v_per_trade_fee;

  -- Profit share bonus: only when the trade closes profitable.
  v_profit_share_fee := 0;
  if p_net_profit_credits is not null and p_net_profit_credits > 0 then
    v_profit_share_fee := floor(p_net_profit_credits * v_rate)::bigint;
    v_total_fee := v_total_fee + v_profit_share_fee;
  end if;

  -- Ensure the Plug-in Wallet bucket exists.
  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, 'plugin', 0)
  on conflict (user_id, wallet_type) do nothing;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'plugin'
  for update;

  if v_balance is null or v_balance < v_total_fee then
    insert into public.plugin_fees (user_id, trade_id, fee_type, amount_credits, status, idempotency_key)
    values (p_user_id, p_trade_id, 'per_trade', v_per_trade_fee, 'insufficient', v_key);
    return false;
  end if;

  -- Debit the combined fee from the Plug-in Wallet.
  v_balance := v_balance - v_total_fee;
  update public.wallets
  set balance_credits = v_balance, updated_at = now()
  where user_id = p_user_id and wallet_type = 'plugin';

  -- Ledger entry: per-trade fee.
  insert into public.wallet_ledger (
    user_id, wallet_type, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) values (
    p_user_id, 'plugin', -v_per_trade_fee, v_balance,
    'per_trade', 'per_trade', 'broker_trade', p_trade_id::text,
    v_key || ':per_trade',
    'Per-trade fee (' || v_per_trade_fee || ' BVcredit)',
    jsonb_build_object('source', 'charge_plugin_fee', 'fee_type', 'per_trade')
  );

  -- Ledger entry: profit share bonus (only when profitable).
  if v_profit_share_fee > 0 then
    insert into public.wallet_ledger (
      user_id, wallet_type, amount_credits, balance_after,
      kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
    ) values (
      p_user_id, 'plugin', -v_profit_share_fee, v_balance,
      'profit_share', 'profit_share', 'broker_trade', p_trade_id::text,
      v_key || ':profit_share',
      'Profit share bonus (' || trim(to_char(v_rate * 100, 'FM990.00')) || '% of net profit)',
      jsonb_build_object('source', 'charge_plugin_fee', 'fee_type', 'profit_share', 'net_profit_credits', p_net_profit_credits)
    );
  end if;

  -- Audit trail: plugin_fees rows for each fee type.
  insert into public.plugin_fees (user_id, trade_id, fee_type, amount_credits, status, idempotency_key)
  values (p_user_id, p_trade_id, 'per_trade', v_per_trade_fee, 'paid', v_key);

  if v_profit_share_fee > 0 then
    insert into public.plugin_fees (user_id, trade_id, fee_type, amount_credits, status, idempotency_key)
    values (p_user_id, p_trade_id, 'profit_share', v_profit_share_fee, 'paid', v_key || ':profit_share');
  end if;

  -- Affiliate commission hook on the total plugin fee.
  perform public.record_affiliate_commission(
    p_user_id,
    'plugin_fee',
    v_key,
    v_total_fee,
    'aff:plugin_fee:' || v_key
  );

  -- Auto-pause sessions when the Plug-in Wallet falls below the floor.
  perform public.enforce_plugin_session_floor(p_user_id);

  return true;
end;
$$;

revoke all on function public.charge_plugin_fee(uuid, bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.charge_plugin_fee(uuid, bigint, bigint, text) to service_role;

-- =====================================================================
-- E) charge_plugin_activation: debit session activation fee (idempotent)
-- =====================================================================
create or replace function public.charge_plugin_activation(
  p_user_id uuid,
  p_session_id bigint,
  p_idempotency_key text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_activation_fee bigint;
  v_balance bigint;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_fee_id bigint;
begin
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  -- Idempotency: replay returns the previous outcome.
  select id into v_fee_id
  from public.plugin_fees
  where idempotency_key = v_key
  limit 1;
  if v_fee_id is not null then
    return true;
  end if;

  select coalesce(ps.plug_in_activation_bv_per_week, 50) into v_activation_fee
  from public.platform_settings ps where ps.id = 1;

  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, 'plugin', 0)
  on conflict (user_id, wallet_type) do nothing;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'plugin'
  for update;

  if v_balance is null or v_balance < v_activation_fee then
    insert into public.plugin_fees (user_id, trade_id, fee_type, amount_credits, status, idempotency_key)
    values (p_user_id, p_session_id, 'activation', v_activation_fee, 'insufficient', v_key);
    return false;
  end if;

  v_balance := v_balance - v_activation_fee;

  update public.wallets
  set balance_credits = v_balance, updated_at = now()
  where user_id = p_user_id and wallet_type = 'plugin';

  insert into public.wallet_ledger (
    user_id, wallet_type, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) values (
    p_user_id, 'plugin', -v_activation_fee, v_balance,
    'activation', 'activation', 'plugin_session', p_session_id::text,
    v_key,
    'Session activation fee (' || v_activation_fee || ' BVcredit / week)',
    jsonb_build_object('source', 'charge_plugin_activation', 'session_id', p_session_id)
  );

  insert into public.plugin_fees (user_id, trade_id, fee_type, amount_credits, status, idempotency_key)
  values (p_user_id, p_session_id, 'activation', v_activation_fee, 'paid', v_key);

  perform public.record_affiliate_commission(
    p_user_id,
    'plugin_fee',
    v_key,
    v_activation_fee,
    'aff:plugin_activation:' || v_key
  );

  return true;
end;
$$;

revoke all on function public.charge_plugin_activation(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.charge_plugin_activation(uuid, bigint, text) to service_role;

-- =====================================================================
-- F) start_plugin_session: charge activation fee, then create session
-- =====================================================================
create or replace function public.start_plugin_session(
  p_user_id uuid,
  p_connection_id bigint default null,
  p_strategy text default 'bvsmart_default',
  p_risk_pct numeric default 1,
  p_idempotency_key text default null
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance bigint;
  v_min bigint;
  v_session_id bigint;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_risk_pct is null or p_risk_pct <= 0 or p_risk_pct > 100 then
    raise exception 'invalid_risk_pct';
  end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  select coalesce(ps.plugin_min_balance_credits, 500) into v_min
  from public.platform_settings ps where ps.id = 1;
  if v_min is null then v_min := 500; end if;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'plugin';
  if v_balance is null then v_balance := 0; end if;

  if v_balance < v_min then
    raise exception 'plugin_session_requires_min_balance';
  end if;

  -- Charge the session activation fee (idempotent). Reject if the fee cannot be debited.
  -- No trade_id yet (session is being created), so pass null for trade_id.
  if not public.charge_plugin_activation(p_user_id, null, v_key || ':activation') then
    raise exception 'plugin_activation_fee_insufficient';
  end if;

  if p_connection_id is not null and not exists (
    select 1 from public.broker_connections bc
    where bc.id = p_connection_id and bc.user_id = p_user_id
  ) then
    raise exception 'connection_not_found';
  end if;

  insert into public.plugin_sessions (user_id, connection_id, strategy, risk_pct, status)
  values (
    p_user_id,
    p_connection_id,
    coalesce(nullif(btrim(p_strategy), ''), 'bvsmart_default'),
    p_risk_pct,
    'active'
  )
  returning id into v_session_id;

  return v_session_id;
end;
$$;

revoke all on function public.start_plugin_session(uuid, bigint, text, numeric, text) from public, anon, authenticated;
grant execute on function public.start_plugin_session(uuid, bigint, text, numeric, text) to authenticated, service_role;
