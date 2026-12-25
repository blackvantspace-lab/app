<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# BlackVant project agent guidelines (Next.js + Supabase + Vercel + NOWPayments)

## English-Only UI Rule
All UI text, labels, dropdown options, button text, toast notifications, error/success messages, and API response messages across `app/`, `components/`, and `lib/` MUST be in English only. No Malay (Bahasa Melayu) text is permitted anywhere in the user-facing interface or API responses.

## Security Review Checklist
All changes to the following must be reviewed before commit & deploy:
- `/api/topup/create` — auth verification (Supabase session), server-side input validation (amountUsd, crypto-only method for public users), idempotency key, and protection of secret env vars (`NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET` — never `NEXT_PUBLIC_`).
- `/api/payment/webhook` — HMAC-SHA512 verification (`x-nowpayments-sig` + `crypto.timingSafeEqual`), idempotency via `public.processed_events` (provider, event_id), wallet crediting only through service-role RPC (`credit_wallet`), and never trust client-side balance updates.
- `/api/wallet/transfer` — RPC `public.transfer_between_wallets` called via `createAdminClient()` (`SUPABASE_SERVICE_ROLE_KEY`); reject same source/destination wallet, invalid amount (< 1 or non-integer), and insufficient balance; ensure debit + credit + `wallet_ledger` in one atomic transaction with a unique `idempotency_key`.
- Supabase RLS — clients must not have insert/update/delete policies on `wallets`, `wallet_ledger`, `topup_orders`, `processed_events`, or `platform_settings`; all writes go through service_role or security-definer RPC.

## Backend & Frontend Patterns
- Do not hardcode configuration values read from `platform_settings` (e.g., `min_topup_usd`, `min_topup_credits`). Use a fallback aligned to `$1.00 USD = 100 BVcredit` and read the actual value from the DB at runtime.
- Do not hardcode stale text (`$10.00`, `1,000 BVcredit`, `"No charges are made — top-up orders are verified manually by an admin."`) in wallet UI, forms, or other pages. Use text consistent with the crypto/NOWPayments flow.
- Currency/credit formatters must not produce a double `$` symbol. Use `Intl.NumberFormat({ style: "currency", currency: "USD" })` once for USD values; BVcredit values are shown without a `$` prefix.
- Payment/transfer endpoints are server-only Next.js App Router routes with authentication; never expose provider secrets or the service-role key to the client.

## Verification Workflow (before commit & deploy)
1. Run `npx tsc --noEmit` — ensure no TypeScript errors.
2. Run `npm run build` — ensure the Next.js build passes.
3. Summarize any required DB migrations (e.g., `supabase/migrations/20261225100000_reduce_min_topup_to_1_usd.sql`) and apply to production via `npx supabase db push --remote --yes` (or Supabase SQL Editor if CLI access is unavailable).
4. Commit to `main` and deploy with `vercel --prod`.

## Files Excluded from Commit
- `laporan-blackvant.md` and `status-live.md` are excluded from `git add` / commit, unless explicitly requested by the user.
