-- Phase 7d-2: Strict wallet transfer allowlist
--
-- 1) Migrate all data from legacy 'analisis' spelling to English 'analysis'.
-- 2) Update new-user wallet trigger to insert 'analysis' instead of 'analisis'.
-- 3) Enforce strict allowlist in transfer_between_wallets:
--       main    -> analysis, plugin, trading      (block bonus)
--       trading -> main, bonus                    (block analysis, plugin)
--       bonus   -> main                           (block analysis, plugin, trading)
--       everything else -> rejected

-- =====================================================================
-- A) Migrate legacy 'analisis' -> English 'analysis' in all tables
-- =====================================================================
UPDATE public.wallets
SET wallet_type = 'analysis'::public.wallet_type
WHERE wallet_type = 'analisis'::public.wallet_type;

UPDATE public.wallet_ledger
SET wallet_type = 'analysis'::public.wallet_type
WHERE wallet_type = 'analisis'::public.wallet_type;

UPDATE public.wallet_ledger
SET counterparty_wallet = 'analysis'::public.wallet_type
WHERE counterparty_wallet = 'analisis'::public.wallet_type;

UPDATE public.wallet_transfers
SET from_wallet = 'analysis'::public.wallet_type
WHERE from_wallet = 'analisis'::public.wallet_type;

UPDATE public.wallet_transfers
SET to_wallet = 'analysis'::public.wallet_type
WHERE to_wallet = 'analisis'::public.wallet_type;

-- =====================================================================
-- B) Update new-user wallet trigger to use 'analysis'
-- =====================================================================
DROP TRIGGER IF EXISTS on_auth_user_created_wallet ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user_wallet();

CREATE OR REPLACE FUNCTION public.handle_new_user_wallet()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.wallets (user_id, wallet_type, balance_credits)
  SELECT new.id, t, 0
  FROM (
    VALUES
      ('main'::public.wallet_type),
      ('analysis'::public.wallet_type),
      ('plugin'::public.wallet_type),
      ('trading'::public.wallet_type),
      ('bonus'::public.wallet_type)
  ) AS t(wallet_type)
  ON CONFLICT (user_id, wallet_type) DO NOTHING;
  RETURN new;
END;
$$;

CREATE TRIGGER on_auth_user_created_wallet
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user_wallet();

-- =====================================================================
-- C) transfer_between_wallets: strict allowlist
-- =====================================================================
DROP FUNCTION IF EXISTS public.transfer_between_wallets(uuid, public.wallet_type, public.wallet_type, bigint, text);

CREATE OR REPLACE FUNCTION public.transfer_between_wallets(
  p_user_id UUID,
  p_from public.wallet_type,
  p_to public.wallet_type,
  p_amount bigint,
  p_idempotency_key text
)
RETURNS TABLE (
  transfer_id bigint,
  from_balance bigint,
  to_balance bigint,
  idempotent_replay boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.wallet_transfers%rowtype;
  v_from_balance bigint;
  v_to_balance bigint;
  v_transfer_id bigint;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'user_id_required'; END IF;
  IF p_from IS NULL OR p_to IS NULL THEN RAISE EXCEPTION 'wallet_type_required'; END IF;
  IF p_from = p_to THEN RAISE EXCEPTION 'same_wallet_not_allowed'; END IF;
  IF p_amount IS NULL OR p_amount < 1 THEN RAISE EXCEPTION 'minimum_transfer_is_1_credit'; END IF;
  IF v_key = '' THEN RAISE EXCEPTION 'idempotency_key_required'; END IF;

  -- Strict allowlist: only these directions are permitted.
  -- main    -> analysis, plugin, trading      (block bonus)
  -- trading -> main, bonus                    (block analysis, plugin)
  -- bonus   -> main                           (block analysis, plugin, trading)
  IF NOT (
    (p_from = 'main'::public.wallet_type
     AND p_to IN ('analysis'::public.wallet_type, 'plugin'::public.wallet_type, 'trading'::public.wallet_type))
    OR (p_from = 'trading'::public.wallet_type
        AND p_to IN ('main'::public.wallet_type, 'bonus'::public.wallet_type))
    OR (p_from = 'bonus'::public.wallet_type
        AND p_to = 'main'::public.wallet_type)
  ) THEN
    RAISE EXCEPTION 'transfer_direction_not_allowed';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextended(p_user_id::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextended(p_user_id::text || ':' || v_key, 0));

  SELECT * INTO v_existing
  FROM public.wallet_transfers wt
  WHERE wt.user_id = p_user_id AND wt.idempotency_key = v_key
  LIMIT 1;
  IF FOUND THEN
    SELECT w.balance_credits INTO v_from_balance FROM public.wallets w
      WHERE w.user_id = p_user_id AND w.wallet_type = p_from;
    SELECT w.balance_credits INTO v_to_balance FROM public.wallets w
      WHERE w.user_id = p_user_id AND w.wallet_type = p_to;
    RETURN QUERY SELECT v_existing.id, COALESCE(v_from_balance, 0), COALESCE(v_to_balance, 0), TRUE;
    RETURN;
  END IF;

  INSERT INTO public.wallets (user_id, wallet_type, balance_credits)
  VALUES (p_user_id, p_from, 0) ON CONFLICT (user_id, wallet_type) DO NOTHING;
  INSERT INTO public.wallets (user_id, wallet_type, balance_credits)
  VALUES (p_user_id, p_to, 0) ON CONFLICT (user_id, wallet_type) DO NOTHING;

  SELECT w.balance_credits INTO v_from_balance FROM public.wallets w
    WHERE w.user_id = p_user_id AND w.wallet_type = p_from FOR UPDATE;
  SELECT w.balance_credits INTO v_to_balance FROM public.wallets w
    WHERE w.user_id = p_user_id AND w.wallet_type = p_to FOR UPDATE;

  IF v_from_balance < p_amount THEN RAISE EXCEPTION 'insufficient_credits'; END IF;

  v_from_balance := v_from_balance - p_amount;
  v_to_balance := v_to_balance + p_amount;

  UPDATE public.wallets SET balance_credits = v_from_balance, updated_at = now()
    WHERE user_id = p_user_id AND wallet_type = p_from;
  UPDATE public.wallets SET balance_credits = v_to_balance, updated_at = now()
    WHERE user_id = p_user_id AND wallet_type = p_to;

  INSERT INTO public.wallet_transfers (user_id, from_wallet, to_wallet, amount, idempotency_key)
  VALUES (p_user_id, p_from, p_to, p_amount, v_key)
  RETURNING id INTO v_transfer_id;

  INSERT INTO public.wallet_ledger (
    user_id, wallet_type, counterparty_wallet, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) VALUES
    (p_user_id, p_from, p_to, -p_amount, v_from_balance,
     'transfer_out', 'transfer_out', 'wallet_transfer', v_transfer_id::text,
     v_key || ':out', 'Transfer to ' || p_to::text,
     jsonb_build_object('transfer_id', v_transfer_id, 'to_wallet', p_to::text)),
    (p_user_id, p_to, p_from, p_amount, v_to_balance,
     'transfer_in', 'transfer_in', 'wallet_transfer', v_transfer_id::text,
     v_key || ':in', 'Transfer from ' || p_from::text,
     jsonb_build_object('transfer_id', v_transfer_id, 'from_wallet', p_from::text));

  RETURN QUERY SELECT v_transfer_id, v_from_balance, v_to_balance, FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_between_wallets(uuid, public.wallet_type, public.wallet_type, bigint, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_between_wallets(uuid, public.wallet_type, public.wallet_type, bigint, text) TO authenticated, service_role;
