-- Phase 8: Member-to-Member (P2P) Transfer
-- Strictly: sender Main Wallet -> recipient Main Wallet only.
-- Uses recipient email for lookup. Atomic debit+credit + wallet_ledger.
-- Idempotent via p_idempotency_key.

-- =====================================================================
-- A) RPC: transfer_main_to_member
-- =====================================================================
CREATE OR REPLACE FUNCTION public.transfer_main_to_member(
  p_sender_id UUID,
  p_recipient_email TEXT,
  p_amount_credits NUMERIC,
  p_idempotency_key TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS TABLE (
  transfer_id BIGINT,
  sender_balance BIGINT,
  recipient_balance BIGINT,
  idempotent_replay BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recipient_id UUID;
  v_sender_balance BIGINT;
  v_recipient_balance BIGINT;
  v_transfer_id BIGINT;
  v_key TEXT := btrim(coalesce(p_idempotency_key, ''));
  v_amount BIGINT := round(p_amount_credits)::bigint;
  v_existing public.wallet_ledger%rowtype;
BEGIN
  IF p_sender_id IS NULL THEN RAISE EXCEPTION 'user_id_required'; END IF;
  IF v_key = '' THEN RAISE EXCEPTION 'idempotency_key_required'; END IF;
  IF v_amount <= 0 THEN RAISE EXCEPTION 'amount_must_be_positive'; END IF;

  -- Case-insensitive email lookup.
  SELECT u.id INTO v_recipient_id
  FROM auth.users u
  WHERE lower(trim(u.email)) = lower(trim(p_recipient_email))
  LIMIT 1;

  IF v_recipient_id IS NULL THEN
    RAISE EXCEPTION 'recipient_not_found';
  END IF;

  -- Reject self-transfer.
  IF v_recipient_id = p_sender_id THEN
    RAISE EXCEPTION 'self_transfer_not_allowed';
  END IF;

  -- Idempotency: check if this sender+key was already processed.
  SELECT * INTO v_existing
  FROM public.wallet_ledger wl
  WHERE wl.user_id = p_sender_id
    AND wl.idempotency_key = v_key
    AND wl.entry_type = 'p2p_transfer_out'
  LIMIT 1;
  IF FOUND THEN
    SELECT w.balance_credits INTO v_sender_balance
      FROM public.wallets w
     WHERE w.user_id = p_sender_id AND w.wallet_type = 'main'::public.wallet_type;
    SELECT w.balance_credits INTO v_recipient_balance
      FROM public.wallets w
     WHERE w.user_id = v_recipient_id AND w.wallet_type = 'main'::public.wallet_type;
    RETURN QUERY SELECT v_existing.id, v_sender_balance, v_recipient_balance, TRUE;
    RETURN;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextended(p_sender_id::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextended(p_sender_id::text || ':' || v_key, 0));

  -- Debit sender Main Wallet.
  SELECT w.balance_credits INTO v_sender_balance
    FROM public.wallets w
   WHERE w.user_id = p_sender_id AND w.wallet_type = 'main'::public.wallet_type
   FOR UPDATE;

  IF v_sender_balance IS NULL OR v_sender_balance < v_amount THEN
    RAISE EXCEPTION 'insufficient_credits';
  END IF;

  v_sender_balance := v_sender_balance - v_amount;

  UPDATE public.wallets
  SET balance_credits = v_sender_balance, updated_at = now()
  WHERE user_id = p_sender_id AND wallet_type = 'main'::public.wallet_type;

  -- Credit recipient Main Wallet (auto-create if missing).
  INSERT INTO public.wallets (user_id, wallet_type, balance_credits)
  VALUES (v_recipient_id, 'main'::public.wallet_type, 0)
  ON CONFLICT (user_id, wallet_type) DO NOTHING;

  SELECT w.balance_credits INTO v_recipient_balance
    FROM public.wallets w
   WHERE w.user_id = v_recipient_id AND w.wallet_type = 'main'::public.wallet_type
   FOR UPDATE;

  v_recipient_balance := v_recipient_balance + v_amount;

  UPDATE public.wallets
  SET balance_credits = v_recipient_balance, updated_at = now()
  WHERE user_id = v_recipient_id AND wallet_type = 'main'::public.wallet_type;

  -- Record transfer idempotency in ledger (sender side).
  INSERT INTO public.wallet_ledger (
    user_id, wallet_type, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) VALUES (
    p_sender_id, 'main'::public.wallet_type, -v_amount, v_sender_balance,
    'p2p_transfer_out', 'p2p_transfer_out', 'p2p_transfer', NULL,
    v_key,
    'P2P transfer out to ' || lower(trim(p_recipient_email)) || coalesce(' (' || p_note || ')', ''),
    jsonb_build_object(
      'source', 'transfer_main_to_member',
      'recipient_email', lower(trim(p_recipient_email)),
      'recipient_id', v_recipient_id,
      'note', p_note
    )
  ) RETURNING id INTO v_transfer_id;

  -- Record recipient credit (same idempotency key, different entry).
  INSERT INTO public.wallet_ledger (
    user_id, wallet_type, amount_credits, balance_after,
    kind, entry_type, ref_type, ref_id, idempotency_key, note, metadata
  ) VALUES (
    v_recipient_id, 'main'::public.wallet_type, v_amount, v_recipient_balance,
    'p2p_transfer_in', 'p2p_transfer_in', 'p2p_transfer', v_transfer_id::text,
    v_key || ':in',
    'P2P transfer in from ' || lower(trim(p_sender_id::text)) || coalesce(' (' || p_note || ')', ''),
    jsonb_build_object(
      'source', 'transfer_main_to_member',
      'sender_id', p_sender_id,
      'note', p_note
    )
  );

  RETURN QUERY SELECT v_transfer_id, v_sender_balance, v_recipient_balance, FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_main_to_member(UUID, TEXT, NUMERIC, TEXT, TEXT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_main_to_member(UUID, TEXT, NUMERIC, TEXT, TEXT) TO service_role;
