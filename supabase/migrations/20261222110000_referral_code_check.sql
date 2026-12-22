-- Public-safe referral code validation for registration notices.
create or replace function public.is_referral_code_valid(p_code text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.referral_code = upper(btrim(coalesce(p_code, '')))
  );
$$;

revoke all on function public.is_referral_code_valid(text) from public;
grant execute on function public.is_referral_code_valid(text) to anon, authenticated, service_role;
