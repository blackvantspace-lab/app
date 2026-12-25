-- Phase 8b: User Payout Wallets
-- Stores each member's default crypto payout wallet for withdrawals.
-- Strict RLS: users can only read/insert/update their own record.

CREATE TABLE IF NOT EXISTS public.user_payout_wallets (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  payout_network TEXT NOT NULL CHECK (length(payout_network) > 0),
  payout_address TEXT NOT NULL CHECK (length(payout_address) > 0),
  wallet_label TEXT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  constraint user_payout_wallets_user_unique UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS user_payout_wallets_user_idx
  ON public.user_payout_wallets (user_id);

ALTER TABLE public.user_payout_wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_payout_wallets_select_own" ON public.user_payout_wallets;
CREATE POLICY "user_payout_wallets_select_own"
ON public.user_payout_wallets FOR SELECT TO authenticated
USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_payout_wallets_insert_own" ON public.user_payout_wallets;
CREATE POLICY "user_payout_wallets_insert_own"
ON public.user_payout_wallets FOR INSERT TO authenticated
WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_payout_wallets_update_own" ON public.user_payout_wallets;
CREATE POLICY "user_payout_wallets_update_own"
ON public.user_payout_wallets FOR UPDATE TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

REVOKE ALL ON TABLE public.user_payout_wallets FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.user_payout_wallets TO authenticated;
GRANT ALL ON TABLE public.user_payout_wallets TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.user_payout_wallets_id_seq TO authenticated;
