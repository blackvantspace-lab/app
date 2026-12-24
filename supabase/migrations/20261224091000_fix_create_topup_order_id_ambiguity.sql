-- Fix: create_topup_order — qualify the topup_orders.id column reference.
-- The function's OUT parameter is also named "id" (returns table (id, credits, status)),
-- which made `returning id into v_id` ambiguous ("column reference \"id\" is ambiguous").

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

  insert into public.topup_orders as o (user_id, method, usd_amount, credits_amount, provider, status, credits)
  values (p_user_id, p_method, p_usd_amount, v_credits, p_provider, 'pending', v_credits::numeric)
  returning o.id into v_id;

  return query select v_id, v_credits, 'pending'::text;
end;
$$;

revoke all on function public.create_topup_order(uuid, text, numeric, text) from public, anon, authenticated;
grant execute on function public.create_topup_order(uuid, text, numeric, text) to authenticated, service_role;