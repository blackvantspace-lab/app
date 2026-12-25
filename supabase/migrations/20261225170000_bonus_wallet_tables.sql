-- Phase 7b: Bonus Wallet - tables, backfill, and RPC directional rules
-- Requires migration 20261225160000_bonus_wallet_enum.sql (adds 'bonus' to wallet_type enum)

-- =====================================================================
-- A) Backfill bonus wallets for all existing users
-- =====================================================================
INSERT INTO public.wallets (user_id, wallet_type, balance_credits)
SELECT u.id, 'bonus'::public.wallet_type, 0
FROM auth.users u
ON CONFLICT (user_id, wallet_type) DO NOTHING;

-- The handle_new_user_wallet trigger already uses enum_range(),
-- so newly registered users will automatically get a bonus wallet.

-- =====================================================================
-- B) bonus_withdrawals table
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.bonus_withdrawals (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  amount_credits bigint NOT NULL CHECK (amount_credits >= 1),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid')),
  payout_method text NOT NULL,
  payout_address text NOT NULL,
  processed_by UUID,
  processed_at timestamptz,
  idempotency_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS bonus_withdrawals_user_idem_uidx
  ON public.bonus_withdrawals (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS bonus_withdrawals_user_created_idx
  ON public.bonus_withdrawals (user_id, created_at DESC);

-- RLS: users view/create their own; service_role/admin approves/rejects/pays.
ALTER TABLE public.bonus_withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bonus_withdrawals_select_own" ON public.bonus_withdrawals;
CREATE POLICY "bonus_withdrawals_select_own"
ON public.bonus_withdrawals FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "bonus_withdrawals_insert_own" ON public.bonus_withdrawals;
CREATE POLICY "bonus_withdrawals_insert_own"
ON public.bonus_withdrawals FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) = user_id);

REVOKE ALL ON TABLE public.bonus_withdrawals FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.bonus_withdrawals TO authenticated;
GRANT ALL ON TABLE public.bonus_withdrawals TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.bonus_withdrawals_id_seq TO authenticated;

-- =====================================================================
-- C) transfer_between_wallets: directional rules for bonus wallet
--    - Block main/analisis/plugin/trading -> bonus (top-up abuse prevention)
--    - Allow bonus -> main/analisis/plugin/trading (spend bonuses internally)
--    - Allow all other wallet-to-wallet transfers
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

  -- Prevent transferring INTO bonus wallet (top-up abuse prevention).
  -- Only verified server-side events (affiliate commissions, profit-share,
  -- admin bonus credits) may credit the bonus wallet.
  IF p_to = 'bonus'::public.wallet_type THEN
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

-- =====================================================================
-- D) settle_affiliate_commissions: credit bonus wallet instead of main
-- =====================================================================
DROP FUNCTION IF EXISTS public.settle_affiliate_commissions(uuid);

CREATE OR REPLACE FUNCTION public.settle_affiliate_commissions(p_referrer_id UUID)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pending numeric(16,2);
  v_credit bigint;
  v_remaining numeric(16,2);
  v_settlement_id bigint;
  v_key text;
  r record;
BEGIN
  IF p_referrer_id IS NULL THEN RETURN 0; END IF;

  PERFORM pg_advisory_xact_lock(hashtextended('affsettle:' || p_referrer_id::text, 0));

  SELECT COALESCE(SUM(ac.commission_credits - ac.credited_credits), 0)::numeric(16,2)
    INTO v_pending
  FROM public.affiliate_commissions ac
  WHERE ac.referrer_id = p_referrer_id
    AND ac.status = 'pending';

  IF v_pending < 1.00 THEN RETURN 0; END IF;

  v_credit := FLOOR(v_pending)::bigint;
  IF v_credit < 1 THEN RETURN 0; END IF;
  v_remaining := v_credit;

  -- Idempotent settlement record.
  INSERT INTO public.affiliate_settlements (referrer_id, amount_credits, idempotency_key)
  VALUES (p_referrer_id, v_credit, 'aff:settle:tmp:' || gen_random_uuid()::text)
  RETURNING id INTO v_settlement_id;

  v_key := 'aff:settle:' || v_settlement_id::text;
  UPDATE public.affiliate_settlements
  SET idempotency_key = v_key
  WHERE id = v_settlement_id;

  -- Allocate the whole-credit payout to the oldest pending rows.
  FOR r IN
    SELECT ac.id,
           (ac.commission_credits - ac.credited_credits)::numeric(16,2) AS remaining
    FROM public.affiliate_commissions ac
    WHERE ac.referrer_id = p_referrer_id
      AND ac.status = 'pending'
    ORDER BY ac.created_at ASC, ac.id ASC
    FOR UPDATE
  LOOP
    IF v_remaining <= 0 THEN
      EXIT;
    END IF;
    IF r.remaining <= v_remaining THEN
      UPDATE public.affiliate_commissions
      SET credited_credits = commission_credits,
          status = 'credited',
          credited_at = now()
      WHERE id = r.id;
      v_remaining := v_remaining - r.remaining;
    ELSE
      UPDATE public.affiliate_commissions
      SET credited_credits = credited_credits + v_remaining
      WHERE id = r.id;
      v_remaining := 0;
    END IF;
  END LOOP;

  -- Credit the bonus wallet (withdrawable) instead of main wallet.
  PERFORM public.credit_wallet(
    p_referrer_id,
    'bonus'::public.wallet_type,
    v_credit,
    'affiliate_commission',
    v_key,
    'affiliate_settlement',
    v_settlement_id::text
  );

  RETURN v_credit;
END;
$$;

REVOKE ALL ON FUNCTION public.settle_affiliate_commissions(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_affiliate_commissions(uuid) TO service_role;

-- =====================================================================
-- E) Sequences
-- =====================================================================
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
