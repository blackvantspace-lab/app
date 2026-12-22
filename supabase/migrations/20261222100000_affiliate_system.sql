-- Phase 7: Affiliate / Referral system for BlackVant Member Area
-- Referral codes (8 uppercase alnum), attribution on signup, settings,
-- commissions ledger, idempotent commission crediting, summary RPC, RLS.

-- =====================================================================
-- B) Affiliate settings & records
-- =====================================================================
create table if not exists public.affiliate_settings (
  id smallint primary key default 1 check (id = 1),
  topup_commission_pct numeric(6,2) not null default 10.0 check (topup_commission_pct >= 0 and topup_commission_pct <= 100),
  plugin_fee_commission_pct numeric(6,2) not null default 20.0 check (plugin_fee_commission_pct >= 0 and plugin_fee_commission_pct <= 100),
  trading_fee_commission_pct numeric(6,2) not null default 20.0 check (trading_fee_commission_pct >= 0 and trading_fee_commission_pct <= 100),
  ai_usage_commission_pct numeric(6,2) not null default 5.0 check (ai_usage_commission_pct >= 0 and ai_usage_commission_pct <= 100),
  cookie_days int not null default 30 check (cookie_days >= 1 and cookie_days <= 365),
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.affiliate_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.affiliate_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users (id) on delete cascade,
  referred_user_id uuid not null unique references auth.users (id) on delete cascade,
  referral_code text not null,
  created_at timestamptz not null default now(),
  constraint affiliate_referrals_no_self check (referrer_id <> referred_user_id)
);

create index if not exists affiliate_referrals_referrer_created_idx
  on public.affiliate_referrals (referrer_id, created_at desc);

create table if not exists public.affiliate_commissions (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users (id) on delete cascade,
  referred_user_id uuid not null references auth.users (id) on delete cascade,
  source_type text not null check (source_type in ('topup','plugin_fee','trading_fee','ai_usage','manual')),
  source_ref_id text,
  base_credits bigint not null check (base_credits >= 0),
  commission_pct numeric(6,2) not null check (commission_pct >= 0 and commission_pct <= 100),
  commission_credits bigint not null check (commission_credits >= 0),
  status text not null default 'pending' check (status in ('pending','credited','cancelled')),
  idempotency_key text not null unique,
  credited_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists affiliate_commissions_referrer_created_idx
  on public.affiliate_commissions (referrer_id, created_at desc);
create index if not exists affiliate_commissions_referred_idx
  on public.affiliate_commissions (referred_user_id);

-- Extend wallet_ledger entry types with affiliate_commission
alter table public.wallet_ledger drop constraint if exists wallet_ledger_entry_type_check;
alter table public.wallet_ledger
  add constraint wallet_ledger_entry_type_check
  check (entry_type in (
    'topup','transfer_in','transfer_out','ai_usage','plugin_fee',
    'trading_pnl','refund','adjustment','withdrawal','affiliate_commission'
  ));

-- =====================================================================
-- A) Profiles referral fields + referral code generator
-- =====================================================================
alter table public.profiles
  add column if not exists referral_code text,
  add column if not exists referred_by uuid references auth.users (id) on delete set null,
  add column if not exists affiliate_status text not null default 'active';

alter table public.profiles drop constraint if exists profiles_affiliate_status_check;
alter table public.profiles
  add constraint profiles_affiliate_status_check check (affiliate_status in ('active','suspended'));

create or replace function public.generate_referral_code()
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_try int := 0;
begin
  loop
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    if not exists (select 1 from public.profiles p where p.referral_code = v_code) then
      return v_code;
    end if;
    v_try := v_try + 1;
    if v_try > 50 then
      -- Extremely unlikely fallback using deterministic uniqueness.
      v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      if not exists (select 1 from public.profiles p where p.referral_code = v_code) then
        return v_code;
      end if;
    end if;
  end loop;
end;
$$;

-- Backfill all existing profiles (including admin), one row at a time so
-- uniqueness checks see codes assigned earlier in the loop.
do $$
declare
  r record;
begin
  for r in select id from public.profiles where referral_code is null loop
    update public.profiles
    set referral_code = public.generate_referral_code()
    where id = r.id and referral_code is null;
  end loop;
end $$;

create unique index if not exists profiles_referral_code_key
  on public.profiles (referral_code);

alter table public.profiles alter column referral_code set not null;

alter table public.profiles drop constraint if exists profiles_referral_code_format;
alter table public.profiles
  add constraint profiles_referral_code_format check (referral_code ~ '^[A-Z0-9]{8}$');

-- Updated new-user trigger: profile + referral attribution
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref text := upper(btrim(coalesce(new.raw_user_meta_data ->> 'ref_code', '')));
  v_referrer_id uuid;
  v_referred_by uuid;
begin
  if v_ref ~ '^[A-Z0-9]{8}$' then
    select p.id into v_referrer_id
    from public.profiles p
    where p.referral_code = v_ref
    limit 1;
    if v_referrer_id is not null and v_referrer_id <> new.id then
      v_referred_by := v_referrer_id;
    end if;
  else
    v_ref := null;
  end if;

  insert into public.profiles (id, full_name, referral_code, referred_by)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    public.generate_referral_code(),
    v_referred_by
  )
  on conflict (id) do nothing;

  if v_referred_by is not null then
    insert into public.affiliate_referrals (referrer_id, referred_user_id, referral_code)
    values (v_referred_by, new.id, v_ref)
    on conflict (referred_user_id) do nothing;
  end if;

  return new;
end;
$$;

-- =====================================================================
-- Updated wallet RPCs: allow 'affiliate_commission' entry_type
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
-- RPC: record_affiliate_commission (idempotent, SECURITY DEFINER)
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
  v_commission bigint;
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

  v_commission := floor((p_base_credits::numeric * v_pct) / 100.0)::bigint;
  if v_commission <= 0 then return null; end if;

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

  perform * from public.credit_wallet(
    v_referrer_id,
    'main'::public.wallet_type,
    v_commission,
    'affiliate_commission',
    v_key,
    'affiliate_commission',
    v_id::text
  );

  update public.affiliate_commissions
  set status = 'credited', credited_at = now()
  where id = v_id;

  return v_id;
end;
$$;

revoke all on function public.record_affiliate_commission(uuid, text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.record_affiliate_commission(uuid, text, text, bigint, text) to service_role;

-- =====================================================================
-- Updated debit_feature: affiliate AI usage hook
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

-- =====================================================================
-- Updated charge_plugin_fee: affiliate plugin fee hook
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

  -- Affiliate hook: plugin fee commission (only after successful paid fee)
  perform public.record_affiliate_commission(
    p_user_id,
    'plugin_fee',
    v_fee_id::text,
    v_fee,
    'aff:plugin_fee:' || v_fee_id::text
  );

  return true;
end;
$$;

revoke all on function public.debit_feature(uuid, text, text, text, text) from public, anon;
grant execute on function public.debit_feature(uuid, text, text, text, text) to authenticated, service_role;
revoke all on function public.charge_plugin_fee(uuid, bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.charge_plugin_fee(uuid, bigint, bigint, text) to service_role;

-- =====================================================================
-- RPC: get_affiliate_summary(p_user_id) -> JSON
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
      select sum(ac.commission_credits)::bigint
      from public.affiliate_commissions ac
      where ac.referrer_id = p_user_id and ac.status = 'credited'
    ), 0),
    'pending_credits', coalesce((
      select sum(ac.commission_credits)::bigint
      from public.affiliate_commissions ac
      where ac.referrer_id = p_user_id and ac.status = 'pending'
    ), 0),
    'commission_by_source', coalesce((
      select jsonb_object_agg(s.source_type, s.total)
      from (
        select ac.source_type, sum(ac.commission_credits)::bigint as total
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
            select sum(ac.commission_credits)::bigint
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
-- C) RLS + grants
-- =====================================================================
alter table public.affiliate_settings enable row level security;
alter table public.affiliate_referrals enable row level security;
alter table public.affiliate_commissions enable row level security;

-- affiliate_settings: public/authenticated SELECT only; writes service_role.
drop policy if exists "affiliate_settings_public_select" on public.affiliate_settings;
create policy "affiliate_settings_public_select"
on public.affiliate_settings for select to anon, authenticated
using (true);

revoke all on table public.affiliate_settings from anon, authenticated;
grant select on table public.affiliate_settings to anon, authenticated;
grant all on table public.affiliate_settings to service_role;

-- affiliate_referrals: referrer can SELECT own referrals only.
drop policy if exists "affiliate_referrals_select_own" on public.affiliate_referrals;
create policy "affiliate_referrals_select_own"
on public.affiliate_referrals for select to authenticated
using ((select auth.uid()) = referrer_id);

revoke all on table public.affiliate_referrals from anon, authenticated;
grant select on table public.affiliate_referrals to authenticated;
grant all on table public.affiliate_referrals to service_role;

-- affiliate_commissions: referrer can SELECT own commissions only.
drop policy if exists "affiliate_commissions_select_own" on public.affiliate_commissions;
create policy "affiliate_commissions_select_own"
on public.affiliate_commissions for select to authenticated
using ((select auth.uid()) = referrer_id);

revoke all on table public.affiliate_commissions from anon, authenticated;
grant select on table public.affiliate_commissions to authenticated;
grant all on table public.affiliate_commissions to service_role;

-- Helper functions execute hardening
revoke all on function public.generate_referral_code() from public, anon, authenticated;
grant execute on function public.generate_referral_code() to service_role;
