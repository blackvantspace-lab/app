-- Phase 7d-1: wallet_type enum: add 'analysis' (English)
-- Separate migration: PostgreSQL disallows using a new enum value in the
-- same transaction where ALTER TYPE ADD VALUE is executed.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname = 'wallet_type' AND e.enumlabel = 'analysis'
  ) THEN
    ALTER TYPE public.wallet_type ADD VALUE 'analysis';
  END IF;
END $$;
