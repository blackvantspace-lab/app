-- Phase 7c: Allow trading -> bonus wallet transfer
-- Keeps main/analisis/plugin -> bonus strictly blocked (top-up abuse prevention).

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

  -- Prevent non-withdrawable internal credits from entering Bonus Wallet.
  -- Only trading (withdrawable) and verified server-side events may credit bonus.
  IF p_to = 'bonus'::public.wallet_type AND p_from <> 'trading'::public.wallet_type THEN
    RAISE EXCEPTION 'bonus_wallet_no_inbound_transfer';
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
