-- =====================================================================
-- AI model router (Gemini primary → Groq failover → optional DeepSeek):
-- extend ai_usage with router observability fields and upgrade
-- record_ai_usage to record provider, failover chain, latency and status.
--
-- Additive only — no wallet RPC, ledger, affiliate or admin behaviour
-- changes. Existing rows keep status='ok'.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) ai_usage: router fields
-- ---------------------------------------------------------------------
alter table public.ai_usage
  add column if not exists failover_from text,
  add column if not exists latency_ms bigint,
  add column if not exists status text not null default 'ok',
  add column if not exists error_detail text;

alter table public.ai_usage
  drop constraint if exists ai_usage_status_check;
alter table public.ai_usage
  add constraint ai_usage_status_check
  check (status in ('ok', 'failed', 'refunded'));

create index if not exists ai_usage_status_created_idx
  on public.ai_usage (status, created_at desc);

-- ---------------------------------------------------------------------
-- 2) record_ai_usage v2 (service_role)
--
-- The five new parameters have defaults, so the classic nine-argument call
-- shape keeps working. The old signature is dropped so PostgREST function
-- matching stays unambiguous; the only caller (app/api/ai/route.ts) is
-- updated in the same release and falls back to the classic shape when this
-- migration has not been applied yet.
-- ---------------------------------------------------------------------
drop function if exists public.record_ai_usage(uuid, text, text, text, text, bigint, bigint, text, text);

create or replace function public.record_ai_usage(
  p_user_id uuid,
  p_feature text,
  p_model text,
  p_data_mode text,
  p_request_id text,
  p_ledger_id bigint,
  p_amount bigint,
  p_ref_type text default null,
  p_ref_id text default null,
  p_provider text default null,
  p_failover_from text default null,
  p_latency_ms bigint default null,
  p_status text default 'ok',
  p_error_detail text default null
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  insert into public.ai_usage (
    user_id, feature, model, data_mode, request_id, ledger_id, credits_used,
    request_meta, provider, failover_from, latency_ms, status, error_detail
  )
  values (
    p_user_id, p_feature, p_model, p_data_mode, p_request_id, p_ledger_id, p_amount,
    jsonb_build_object('ref_type', p_ref_type, 'ref_id', p_ref_id),
    p_provider, p_failover_from, p_latency_ms, p_status, p_error_detail
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.record_ai_usage(uuid, text, text, text, text, bigint, bigint, text, text, text, text, bigint, text, text) from public, anon, authenticated;
grant execute on function public.record_ai_usage(uuid, text, text, text, text, bigint, bigint, text, text, text, text, bigint, text, text) to service_role;