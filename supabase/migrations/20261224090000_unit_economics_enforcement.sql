-- Task B1: Enforce approved unit economics, non-withdrawable BVcredit & affiliate rules.
-- Unit: 1 USD = 100 BVcredit (unchanged).
--
-- 1) BVcredit in Main / Analysis / Plug-in wallets is NON-WITHDRAWABLE.
--    Only the BVsmart Trading Wallet (Managed Pilot) allows withdrawal requests
--    via managed_withdrawals + manual admin approval.
-- 2) Minimum top-up: $10.00 USD = 1,000 BVcredit (platform_settings).
-- 3) Plug-in session rules: activation requires >= 500 BVcredit in the Plug-in
--    wallet; auto-pause when balance < 300 BVcredit; 30% profit-share fee.
-- 4) Affiliate commissions are accrued as numeric(12,2) 'pending' rows
--    (fractional values such as 0.25 BVcredit are preserved) and settled to the
--    referrer's Main Wallet as integer credits once pending >= 1.00 BVcredit.

-- =====================================================================
-- A) platform_settings (single row, server-managed)
-- =====================================================================
create table if not exists public.platform_settings (
  id smallint primary key default 1 check (id = 1),
  min_topup_usd numeric(10,2) not null default 10.00 check (min_topup_usd > 0),
  min_topup_credits bigint not null default 1000 check (min_topup_credits > 0),
  plugin_min_balance_credits bigint not null default 500 check (plugin_min_balance_credits >= 0),
  plugin_pause_balance_credits bigint not null default 300 check (plugin_pause_balance_credits >= 0),
  plugin_profit_share_pct numeric(5,2) not null default 30.00 check (plugin_profit_share_pct >= 0 and plugin_profit_share_pct <= 100),
  updated_at timestamptz not null default now()
);

comment on table public.platform_settings is 'Approved unit-economics settings. Public-readable; writes service-role only.';

insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

alter table public.platform_settings enable row level security;

drop policy if exists "platform_settings_public_select" on public.platform_settings;
create policy "platform_settings_public_select"
on public.platform_settings for select to anon, authenticated
using (true);

revoke all on table public.platform_settings from anon, authenticated;
grant select on table public.platform_settings to anon, authenticated;
grant all on table public.platform_settings to service_role;

-- =====================================================================
-- B) affiliate_commissions: numeric fractional accrual + settlement state
-- =====================================================================
alter table public.affiliate_commissions
  alter column commission_credits type numeric(12,2)
  using commission_credits::numeric(12,2);

alter table public.affiliate_commissions
  add column if not exists credited_credits numeric(12,2) not null default 0;

-- Rows already paid out under the old bigint scheme count as fully credited.
update public.affiliate_commissions
set credited_credits = commission_credits
where status = 'credited' and credited_credits = 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'affiliate_commissions_credited_bounds'
      and conrelid = 'public.affiliate_commissions'::regclass
  ) then
    alter table public.affiliate_commissions
      add constraint affiliate_commissions_credited_bounds
      check (credited_credits >= 0 and credited_credits <= commission_credits);
  end if;
end $$;

-- =====================================================================
-- C) affiliate_settlements (idempotent whole-credit payouts to Main Wallet)
-- =====================================================================
create table if not exists public.affiliate_settlements (
  id bigint primary key generated always as identity,
  referrer_id uuid not null references auth.users (id) on delete cascade,
  amount_credits bigint not null check (amount_credits >= 1),
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists affiliate_settlements_referrer_created_idx
  on public.affiliate_settlements (referrer_id, created_at desc);

alter table public.affiliate_settlements enable row level security;

drop policy if exists "affiliate_settlements_select_own" on public.affiliate_settlements;
create policy "affiliate_settlements_select_own"
on public.affiliate_settlements for select to authenticated
using ((select auth.uid()) = referrer_id);

revoke all on table public.affiliate_settlements from anon, authenticated;
grant select on table public.affiliate_settlements to authenticated;
grant all on table public.affiliate_settlements to service_role;

-- =====================================================================
-- D) RPC: settle_affiliate_commissions (service_role)
-- Accrues fractional pending commissions and pays whole-credit amounts
-- (floor of pending total) to the referrer's Main Wallet once >= 1.00 BVcredit.
-- =====================================================================
create or replace function public.settle_affiliate_commissions(p_referrer_id uuid)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pending numeric(16,2);
  v_credit bigint;
  v_remaining numeric(16,2);
  v_settlement_id bigint;
  v_key text;
  r record;
begin
  if p_referrer_id is null then return 0; end if;

  perform pg_advisory_xact_lock(hashtextextended('affsettle:' || p_referrer_id::text, 0));

  select coalesce(sum(ac.commission_credits - ac.credited_credits), 0)::numeric(16,2)
    into v_pending
  from public.affiliate_commissions ac
  where ac.referrer_id = p_referrer_id
    and ac.status = 'pending';

  if v_pending < 1.00 then return 0; end if;

  v_credit := floor(v_pending)::bigint;
  if v_credit < 1 then return 0; end if;
  v_remaining := v_credit;

  -- Idempotent settlement record; the wallet-credit key is derived from its id.
  insert into public.affiliate_settlements (referrer_id, amount_credits, idempotency_key)
  values (p_referrer_id, v_credit, 'aff:settle:tmp:' || gen_random_uuid()::text)
  returning id into v_settlement_id;

  v_key := 'aff:settle:' || v_settlement_id::text;
  update public.affiliate_settlements
  set idempotency_key = v_key
  where id = v_settlement_id;

  -- Allocate the whole-credit payout to the oldest pending rows.
  for r in
    select ac.id,
           (ac.commission_credits - ac.credited_credits)::numeric(16,2) as remaining
    from public.affiliate_commissions ac
    where ac.referrer_id = p_referrer_id
      and ac.status = 'pending'
    order by ac.created_at asc, ac.id asc
    for update
  loop
    if v_remaining <= 0 then
      exit;
    end if;
    if r.remaining <= v_remaining then
      update public.affiliate_commissions
      set credited_credits = commission_credits,
          status = 'credited',
          credited_at = now()
      where id = r.id;
      v_remaining := v_remaining - r.remaining;
    else
      update public.affiliate_commissions
      set credited_credits = credited_credits + v_remaining
      where id = r.id;
      v_remaining := 0;
    end if;
  end loop;

  perform public.credit_wallet(
    p_referrer_id,
    'main'::public.wallet_type,
    v_credit,
    'affiliate_commission',
    v_key,
    'affiliate_settlement',
    v_settlement_id::text
  );

  return v_credit;
end;
$$;

revoke all on function public.settle_affiliate_commissions(uuid) from public, anon, authenticated;
grant execute on function public.settle_affiliate_commissions(uuid) to service_role;

-- =====================================================================
-- E) RPC: record_affiliate_commission (updated — numeric accrual, no bigint)
-- =====================================================================
create or replace function public.record_affiliate_commission(
  p_referred_user_id uuid,
  p_source_type text,
  p_source_ref_id text,
  p_base_credits bigint,
  p_idempotency_key text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_referrer_id uuid;
  v_referrer_status text;
  v_settings public.affiliate_settings%rowtype;
  v_pct numeric;
  v_commission numeric(12,2);
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_existing uuid;
  v_id uuid;
begin
  if p_referred_user_id is null then return null; end if;
  if p_base_credits is null or p_base_credits <= 0 then return null; end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;
  if p_source_type is null or p_source_type not in ('topup','plugin_fee','trading_fee','ai_usage','manual') then
    return null;
  end if;

  -- Anti-abuse: no self-referral.
  select p.referred_by into v_referrer_id
  from public.profiles p
  where p.id = p_referred_user_id;
  if v_referrer_id is null or v_referrer_id = p_referred_user_id then return null; end if;

  select p.affiliate_status into v_referrer_status
  from public.profiles p
  where p.id = v_referrer_id;
  if v_referrer_status is distinct from 'active' then return null; end if;

  select * into v_settings from public.affiliate_settings where id = 1;
  if not found or v_settings.active is not true then return null; end if;

  v_pct := case p_source_type
    when 'topup' then v_settings.topup_commission_pct
    when 'plugin_fee' then v_settings.plugin_fee_commission_pct
    when 'trading_fee' then v_settings.trading_fee_commission_pct
    when 'ai_usage' then v_settings.ai_usage_commission_pct
    when 'manual' then v_settings.topup_commission_pct
    else 0
  end;
  if v_pct is null or v_pct <= 0 then return null; end if;

  -- Exact fractional commission preserved (e.g. 5 BVcredit * 5% = 0.25 BVcredit).
  v_commission := round((p_base_credits::numeric * v_pct) / 100.0, 2);
  if v_commission <= 0 then return null; end if;

  -- Anti-abuse: unique idempotency key per commission event.
  perform pg_advisory_xact_lock(hashtextextended('aff:' || v_key, 0));

  select ac.id into v_existing
  from public.affiliate_commissions ac
  where ac.idempotency_key = v_key
  limit 1;
  if v_existing is not null then return v_existing; end if;

  insert into public.affiliate_commissions (
    referrer_id, referred_user_id, source_type, source_ref_id,
    base_credits, commission_pct, commission_credits, status, idempotency_key
  ) values (
    v_referrer_id, p_referred_user_id, p_source_type, p_source_ref_id,
    p_base_credits, v_pct, v_commission, 'pending', v_key
  )
  on conflict (idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    select ac.id into v_existing
    from public.affiliate_commissions ac
    where ac.idempotency_key = v_key
    limit 1;
    return v_existing;
  end if;

  -- Accrue to the pending pool and settle whole-credit payouts (>= 1.00 BVcredit).
  perform public.settle_affiliate_commissions(v_referrer_id);

  return v_id;
end;
$$;

revoke all on function public.record_affiliate_commission(uuid, text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.record_affiliate_commission(uuid, text, text, bigint, text) to service_role;

-- =====================================================================
-- F) RPC: get_affiliate_summary (updated — numeric totals)
-- =====================================================================
create or replace function public.get_affiliate_summary(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
  v_result jsonb;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;

  select p.referral_code into v_code from public.profiles p where p.id = p_user_id;

  select jsonb_build_object(
    'referral_code', v_code,
    'total_referred', (
      select count(*)::int from public.affiliate_referrals ar where ar.referrer_id = p_user_id
    ),
    'active_referrals', (
      select count(*)::int
      from public.affiliate_referrals ar
      join public.profiles rp on rp.id = ar.referred_user_id
      where ar.referrer_id = p_user_id and rp.affiliate_status = 'active'
    ),
    'total_earned_credits', coalesce((
      select sum(ac.credited_credits)::numeric(16,2)
      from public.affiliate_commissions ac
      where ac.referrer_id = p_user_id and ac.status = 'credited'
    ), 0),
    'pending_credits', coalesce((
      select sum(ac.commission_credits - ac.credited_credits)::numeric(16,2)
      from public.affiliate_commissions ac
      where ac.referrer_id = p_user_id and ac.status = 'pending'
    ), 0),
    'commission_by_source', coalesce((
      select jsonb_object_agg(s.source_type, s.total)
      from (
        select ac.source_type, sum(ac.credited_credits)::numeric(16,2) as total
        from public.affiliate_commissions ac
        where ac.referrer_id = p_user_id and ac.status = 'credited'
        group by ac.source_type
      ) s
    ), '{}'::jsonb),
    'recent_referrals', coalesce((
      select jsonb_agg(row_to_json(rr)::jsonb order by rr.joined_at desc)
      from (
        select
          coalesce(
            nullif(btrim(pr.full_name), ''),
            case when u.email is null then 'Member'
                 else left(u.email, 2) || '***' || coalesce(substr(u.email, strpos(u.email, '@')), '')
            end
          ) as display_name,
          case when u.email is null then '***'
               else left(u.email, 2) || '***' || coalesce(substr(u.email, strpos(u.email, '@')), '')
          end as masked_email,
          ar.created_at as joined_at,
          coalesce((
            select sum(ac.credited_credits)::numeric(16,2)
            from public.affiliate_commissions ac
            where ac.referrer_id = p_user_id
              and ac.referred_user_id = ar.referred_user_id
              and ac.status = 'credited'
          ), 0) as total_commission_credits
        from public.affiliate_referrals ar
        join auth.users u on u.id = ar.referred_user_id
        left join public.profiles pr on pr.id = ar.referred_user_id
        where ar.referrer_id = p_user_id
        order by ar.created_at desc
        limit 10
      ) rr
    ), '[]'::jsonb),
    'recent_commissions', coalesce((
      select jsonb_agg(row_to_json(cc)::jsonb order by cc.created_at desc)
      from (
        select
          ac.id,
          ac.source_type,
          ac.source_ref_id,
          ac.base_credits,
          ac.commission_pct,
          ac.commission_credits,
          ac.credited_credits,
          ac.status,
          ac.created_at
        from public.affiliate_commissions ac
        where ac.referrer_id = p_user_id
        order by ac.created_at desc
        limit 20
      ) cc
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_affiliate_summary(uuid) from public, anon;
grant execute on function public.get_affiliate_summary(uuid) to authenticated, service_role;

-- =====================================================================
-- G) Non-withdrawable BVcredit: block Main/Analysis/Plug-in withdrawals
-- =====================================================================

-- request_withdrawal is permanently disabled: BVcredit in Main / Analysis /
-- Plug-in wallets is internal usage credit and cannot be converted to
-- cash/crypto. Only the BVsmart Trading Wallet (Managed Pilot) allows
-- withdrawal requests, via request_managed_withdrawal + admin approval.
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
begin
  raise exception 'bvcredit_non_withdrawable';
end;
$$;

revoke all on function public.request_withdrawal(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.request_withdrawal(uuid, bigint, text) to authenticated, service_role;

-- Managed Pilot withdrawal requests (Trading Wallet only, admin-approved).
create or replace function public.request_managed_withdrawal(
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
  v_key text;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then raise exception 'not_authorized'; end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_amount is null or p_amount < 1 then raise exception 'invalid_amount'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':managed_withdrawal', 0));

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'trading'
  for update;

  if v_balance is null or v_balance < p_amount then
    raise exception 'insufficient_credits';
  end if;

  v_key := 'managed_withdrawal:' || coalesce(nullif(btrim(p_ref), ''), gen_random_uuid()::text);

  insert into public.managed_withdrawals (user_id, amount_credits, ref, idempotency_key)
  values (p_user_id, p_amount, nullif(btrim(p_ref), ''), v_key)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.request_managed_withdrawal(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.request_managed_withdrawal(uuid, bigint, text) to authenticated, service_role;

-- =====================================================================
-- H) debit_wallet / credit_wallet guards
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
  if v_entry_type not in ('topup','transfer_in','transfer_out','ai_usage','plugin_fee','trading_pnl','refund','adjustment','withdrawal','affiliate_commission') then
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
  if v_entry_type not in ('topup','transfer_in','transfer_out','ai_usage','plugin_fee','trading_pnl','refund','adjustment','withdrawal','affiliate_commission') then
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
-- I) Minimum top-up: $10.00 USD = 1,000 BVcredit
-- =====================================================================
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
  v_min_usd numeric(10,2) := 10.00;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then raise exception 'not_authorized'; end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_method not in ('crypto','manual') then raise exception 'invalid_method'; end if;
  if p_usd_amount is null or p_usd_amount <= 0 then raise exception 'invalid_usd_amount'; end if;

  select coalesce(ps.min_topup_usd, 10.00) into v_min_usd
  from public.platform_settings ps
  where ps.id = 1;
  if v_min_usd is null then v_min_usd := 10.00; end if;

  -- Reject top-ups below the approved minimum ($10.00 USD = 1,000 BVcredit).
  if p_usd_amount < v_min_usd then
    raise exception 'minimum_topup_not_met';
  end if;

  v_credits := round(p_usd_amount * 100)::bigint;

  insert into public.topup_orders (user_id, method, usd_amount, credits_amount, provider, status, credits)
  values (p_user_id, p_method, p_usd_amount, v_credits, p_provider, 'pending', v_credits::numeric)
  returning id into v_id;

  return query select v_id, v_credits, 'pending';
end;
$$;

revoke all on function public.create_topup_order(uuid, text, numeric, text) from public, anon, authenticated;
grant execute on function public.create_topup_order(uuid, text, numeric, text) to authenticated, service_role;

-- =====================================================================
-- J) Plug-in session floor enforcement + session RPCs
-- =====================================================================
create or replace function public.enforce_plugin_session_floor(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance bigint;
  v_pause_at bigint;
  v_count integer;
begin
  if p_user_id is null then return 0; end if;

  select coalesce(ps.plugin_pause_balance_credits, 300) into v_pause_at
  from public.platform_settings ps
  where ps.id = 1;
  if v_pause_at is null then v_pause_at := 300; end if;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'plugin';
  if v_balance is null then v_balance := 0; end if;

  if v_balance >= v_pause_at then return 0; end if;

  update public.plugin_sessions
  set status = 'paused'
  where user_id = p_user_id and status = 'active';

  get diagnostics v_count = row_count;
  return coalesce(v_count, 0);
end;
$$;

revoke all on function public.enforce_plugin_session_floor(uuid) from public, anon, authenticated;
grant execute on function public.enforce_plugin_session_floor(uuid) to service_role;

-- Start a Plug-in session: requires >= 500 BVcredit ($5) in the Plug-in Wallet.
create or replace function public.start_plugin_session(
  p_user_id uuid,
  p_connection_id bigint default null,
  p_strategy text default 'bvsmart_default',
  p_risk_pct numeric default 1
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
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_risk_pct is null or p_risk_pct <= 0 or p_risk_pct > 100 then
    raise exception 'invalid_risk_pct';
  end if;

  select coalesce(ps.plugin_min_balance_credits, 500) into v_min
  from public.platform_settings ps
  where ps.id = 1;
  if v_min is null then v_min := 500; end if;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'plugin';
  if v_balance is null then v_balance := 0; end if;

  if v_balance < v_min then
    raise exception 'plugin_session_requires_min_balance';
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

revoke all on function public.start_plugin_session(uuid, bigint, text, numeric) from public, anon, authenticated;
grant execute on function public.start_plugin_session(uuid, bigint, text, numeric) to authenticated, service_role;

-- Pause Plug-in session(s): user-initiated pause (all active, or one by id).
create or replace function public.pause_plugin_session(
  p_user_id uuid,
  p_session_id bigint default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null then raise exception 'user_id_required'; end if;

  update public.plugin_sessions
  set status = 'paused'
  where user_id = p_user_id
    and status = 'active'
    and (p_session_id is null or id = p_session_id);

  get diagnostics v_count = row_count;
  return coalesce(v_count, 0);
end;
$$;

revoke all on function public.pause_plugin_session(uuid, bigint) from public, anon, authenticated;
grant execute on function public.pause_plugin_session(uuid, bigint) to authenticated, service_role;

-- =====================================================================
-- K) charge_plugin_fee (updated — settings-driven rate, auto-pause floor)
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
  v_rate numeric(6,4) := 0.3000;
  v_fee bigint;
  v_balance bigint;
  v_fee_id bigint;
  v_status text;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
begin
  if p_user_id is null then raise exception 'user_id_required'; end if;
  if p_net_profit_credits is null or p_net_profit_credits <= 0 then raise exception 'invalid_net_profit'; end if;
  if v_key = '' then raise exception 'idempotency_key_required'; end if;

  select coalesce(ps.plugin_profit_share_pct, 30.0) / 100.0 into v_rate
  from public.platform_settings ps
  where ps.id = 1;
  if v_rate is null then v_rate := 0.3000; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || v_key, 0));

  select pf.id, pf.status into v_fee_id, v_status
  from public.profit_fees pf
  where pf.idempotency_key = v_key
  limit 1;
  if v_fee_id is not null then
    return v_status = 'paid';
  end if;

  v_fee := floor(p_net_profit_credits * v_rate)::bigint;

  insert into public.wallets (user_id, wallet_type, balance_credits)
  values (p_user_id, 'plugin', 0)
  on conflict (user_id, wallet_type) do nothing;

  select w.balance_credits into v_balance
  from public.wallets w
  where w.user_id = p_user_id and w.wallet_type = 'plugin'
  for update;

  if v_balance is null or v_balance < v_fee then
    insert into public.profit_fees (user_id, trade_id, net_profit_credits, fee_rate, fee_credits, status, idempotency_key)
    values (p_user_id, p_trade_id, p_net_profit_credits, v_rate, v_fee, 'insufficient', v_key);
    return false;
  end if;

  v_balance := v_balance - v_fee;

  update public.wallets
  set balance_credits = v_balance, updated_at = now()
  where user_id = p_user_id and wallet_type = 'plugin';

  insert into public.profit_fees (user_id, trade_id, net_profit_credits, fee_rate, fee_credits, status, idempotency_key)
  values (p_user_id, p_trade_id, p_net_profit_credits, v_rate, v_fee, 'paid', v_key)
  returning id into v_fee_id;

  insert into public.wallet_ledger (
    user_id, wallet_type, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) values (
    p_user_id, 'plugin', -v_fee, v_balance,
    'plugin_fee', 'plugin_fee', 'broker_trade', p_trade_id::text, v_key,
    'Plugin profit-share fee (' || trim(to_char(v_rate * 100, 'FM990.00')) || '%)',
    jsonb_build_object('source', 'charge_plugin_fee', 'fee_id', v_fee_id, 'net_profit_credits', p_net_profit_credits)
  );

  -- Affiliate hook: plugin fee commission (only after successful paid fee)
  perform public.record_affiliate_commission(
    p_user_id,
    'plugin_fee',
    v_fee_id::text,
    v_fee,
    'aff:plugin_fee:' || v_fee_id::text
  );

  -- Auto-pause sessions when the Plug-in Wallet falls below the floor.
  perform public.enforce_plugin_session_floor(p_user_id);

  return true;
end;
$$;

revoke all on function public.charge_plugin_fee(uuid, bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.charge_plugin_fee(uuid, bigint, bigint, text) to service_role;

-- =====================================================================
-- L) transfer_between_wallets (updated — auto-pause when Plug-in drains)
-- =====================================================================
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

  -- Auto-pause Plug-in sessions when the Plug-in Wallet falls below the floor.
  if p_from = 'plugin' then
    perform public.enforce_plugin_session_floor(p_user_id);
  end if;

  return query select v_transfer_id, v_from_balance, v_to_balance, false;
end;
$$;

revoke all on function public.transfer_between_wallets(uuid, public.wallet_type, public.wallet_type, bigint, text) from public, anon;
grant execute on function public.transfer_between_wallets(uuid, public.wallet_type, public.wallet_type, bigint, text) to authenticated, service_role;