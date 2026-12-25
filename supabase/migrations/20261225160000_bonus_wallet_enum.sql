-- Phase 7a: Bonus Wallet - add 'bonus' to wallet_type enum
-- Must be separate migration: PostgreSQL disallows using a new enum value
-- in the same transaction where ALTER TYPE ADD VALUE is executed.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = 'wallet_type' AND e.enumlabel = 'bonus'
  ) THEN
    ALTER TYPE public.wallet_type ADD VALUE 'bonus';
  END IF;
END $$;
