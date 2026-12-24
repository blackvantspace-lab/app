## v0.2.1 - 2026-12-24 — AI model router: Gemini primary → Groq failover → optional DeepSeek

### ✅ Completed Features
- **Tiered AI router** (`lib/ai/router.ts` + `lib/ai/provider.ts`): `/api/ai` now answers through configured tiers in failover order — Tier 1 Gemini (`AI_PROVIDER_PRIMARY`, `GEMINI_*`, falling back to legacy `AI_BASE_URL`/`AI_MODEL`/`AI_API_KEY`), Tier 2 Groq (`GROQ_*`), Tier 3 DeepSeek (optional; skipped safely when `DEEPSEEK_API_KEY` is empty/missing).
- **Auth header rules**: Gemini surfaces (keys starting with `AQ.` or any `generativelanguage.googleapis.com` base URL) authenticate exclusively with `x-goog-api-key` on the native `:generateContent` endpoint — never `Authorization: Bearer`; Groq & DeepSeek use `Authorization: Bearer` on the OpenAI-compatible `/chat/completions` surface.
- **Failover + cooldown**: 429/5xx/timeout/auth failures move the request to the next tier; failing providers enter a server-side cooldown (60s rate-limit, 30s server error, 5min auth) so they are not spammed. Success clears the cooldown.
- **Refund safety net unchanged**: when every tier fails the router throws, the route refunds the 5 BVcredit debit via the idempotent `refund:<requestId>` credit and now also records the attempt in `ai_usage` (`status='refunded'`, or `'failed'` if the refund could not be confirmed).
- **ai_usage router logging**: success rows now record `provider`, `model`, `failover_from`, `latency_ms`, `request_id`, `ledger_id`, `data_mode`, `status='ok'` via `record_ai_usage` v2; the route falls back to the classic signature when the DB has not been migrated yet.
- **Verification**: `npx tsc --noEmit` and `npm run build` pass.

### 📦 Changes
- Added `lib/ai/router.ts` and `supabase/migrations/20261224120000_ai_usage_router_fields.sql` (**pending apply** — `supabase db push`; additive only, no wallet/affiliate/admin RPC changes).
- Modified `lib/ai/provider.ts` (tier resolution + per-tier calls), `lib/ai.ts` (`llmReply` returns routing metadata), `app/api/ai/route.ts` (router call + full usage recording), `.env.example` (new router env names).

## v0.2.0 - 2026-12-24 — Task B1: Unit economics, non-withdrawable BVcredit & affiliate rules

### ✅ Completed Features
- **Non-withdrawable BVcredit**: `request_withdrawal` RPC permanently blocked (`bvcredit_non_withdrawable`); `debit_wallet` rejects `withdrawal` entries outside the Trading wallet; admin cannot mark Main-wallet withdrawal requests as paid. Wallet page shows a clear notice; only the BVsmart Trading Wallet (Managed Pilot) offers withdrawal requests via `request_managed_withdrawal` + manual admin approval (`managed_withdrawals`).
- **Minimum top-up $10.00 USD = 1,000 BVcredit**: new `platform_settings` table; `create_topup_order` rejects below-minimum amounts (`minimum_topup_not_met`); `/api/topup/create` implemented with server-side validation and a new `TopupForm` UI (manual/crypto methods, no auto-charge); admin approval also enforces the minimum.
- **BVsmart Plug-in Wallet rules**: sessions can only start with ≥ 500 BVcredit (`start_plugin_session`); sessions auto-pause below 300 BVcredit (`enforce_plugin_session_floor`, hooked into `charge_plugin_fee` and `transfer_between_wallets`); 30% profit-share fee remains deducted from the Plug-in Wallet (rate now settings-driven); new `PluginSessionPanel` UI with start/pause controls and floor notices.
- **Affiliate fractional accrual**: `affiliate_commissions.commission_credits` is now `numeric(12,2)` with a `credited_credits` column; commissions (e.g. 5 BV × 5% = 0.25 BV) accrue as `pending` and `settle_affiliate_commissions` pays whole-credit (floor) amounts to the referrer's Main Wallet once pending ≥ 1.00 BVcredit, recorded in `affiliate_settlements` with unique idempotency keys. Self-referral remains blocked; `get_affiliate_summary` returns numeric totals.
- **Managed pilot**: Trading page now has a withdrawal request form + history, no-principal-guarantee notices, and default 30%/70% profit-share copy. Admin messages converted to English.
- **Verification**: `npx tsc --noEmit` and `npm run build` pass; migrations applied to production Supabase; E2E tested against live RPCs (fractional accrual, settlement, idempotent replay, self-referral block, plugin min-balance/fee/auto-pause, top-up minimum).

### 📦 Changes
- Added `supabase/migrations/20261224090000_unit_economics_enforcement.sql` and `20261224091000_fix_create_topup_order_id_ambiguity.sql`
- Modified `app/api/topup/create/route.ts`, `app/members/{wallet,trading,plugin,affiliate,admin}/page.tsx`, `app/members/page.tsx`, `lib/admin/actions.ts`, `lib/members/actions.ts`
- Added `components/members/{TopupForm,ManagedWithdrawalForm,PluginSessionPanel}.tsx`

## v0.1.0 - 2026-12-22

### ✅ Completed Features
- **Password Input Component**: Created `components/ui/PasswordInput.tsx` with show/hide toggle, accessible ARIA attributes, keyboard navigation, and theme-aware styling.
- **Login Form**: Replaced password field with `PasswordInput` component.
- **Register Form**: Updated password and confirm password fields to use `PasswordInput`.
- **Settings Page**: Added `ChangePasswordForm` component using `PasswordInput` for new password and confirmation.
- **Admin Account Guard**: Added `role` column to `profiles` table with RLS, and admin guard logic in `lib/auth/session.ts` (`requireUser` and `getProfile`).
- **Admin Page**: Added `/members/admin` page with guard that only allows `admin` role or users in `ADMIN_EMAILS` env variable.
- **Password Change Flow**: Admin can change password via `/members/settings` using `ChangePasswordForm` (server action `updatePassword`).
- **Admin Account Setup**: Requires `SUPABASE_SERVICE_ROLE_KEY` to create admin account via Supabase Admin API (not included in this commit).
- **Validation**: Password fields enforce 8-character minimum; existing forms maintain validation.
- **Build Verification**: `npx tsc --noEmit` and `npm run build` completed successfully.
- **Deployment**: Ready for production deployment after admin setup.

### ⚠️ Known Limitations
- Admin account creation requires `SUPABASE_SERVICE_ROLE_KEY` which is not available in this environment; user must provide it to complete admin setup.
- Admin role enforcement is ready but not yet applied without the secret key.

### 📦 Changes
- Added `components/ui/PasswordInput.tsx`
- Modified `components/auth/LoginForm.tsx` and `components/auth/RegisterForm.tsx` to use `PasswordInput`
- Added `components/members/ChangePasswordForm.tsx` and updated `app/members/settings/page.tsx`
- Added `lib/auth/actions.ts` with `updatePassword` action
- Updated `lib/auth/session.ts` to include `requireUser` and `getProfile` helpers
- Updated `supabase/migrations/20261222090000_multiwallet_bvsmart_prototype.sql` to include `role` column in profiles table
- Updated `.env.example` to include `ADMIN_EMAILS` and `SUPABASE_SERVICE_ROLE_KEY` placeholders
- Added admin guard logic in `lib/auth/session.ts` and `app/members/settings/page.tsx`
- Added admin guard in `app/members/layout.tsx` (profile menu)
- Added admin page route `/members/admin` with guard logic

### 🚀 Next Steps
1. Provide `SUPABASE_SERVICE_ROLE_KEY` to create admin account via Supabase Admin API.
2. Deploy production after admin setup.