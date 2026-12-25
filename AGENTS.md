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

## Security Review Checklist
Semua perubahan pada titik berikut wajib disemak sebelum commit & deploy:
- `/api/topup/create` — pengesahan auth (Supabase session), validasi input server-side (amountUsd, method crypto sahaja untuk pengguna awam), idempotency key, dan perlindungan secret env vars (`NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET` — never `NEXT_PUBLIC_`).
- `/api/payment/webhook` — verifikasi HMAC-SHA512 (`x-nowpayments-sig` + `crypto.timingSafeEqual`), idempotensi melalui `public.processed_events` (provider, event_id), kredit wallet hanya melalui service-role RPC (`credit_wallet`), dan jangan pernah mempercayai pembaruan balance dari sisi klien.
- `/api/wallet/transfer` — pemanggilan RPC `public.transfer_between_wallets` melalui `createAdminClient()` (`SUPABASE_SERVICE_ROLE_KEY`); tolak wallet asal = tujuan, jumlah < 1 / bukan integer, dan baki tidak mencukupi; pastikan debit + kredit + `wallet_ledger` dalam satu transaksi atomik dengan `idempotency_key` unik.
- Supabase RLS — klien tidak boleh mempunyai kebijakan insert/update/delete pada `wallets`, `wallet_ledger`, `topup_orders`, `processed_events`, dan `platform_settings`; semua write dilakukan melalui service_role atau RPC security definer.

## Backend & Frontend Patterns
- Jangan hardcode nilai konfigurasi yang dibaca dari `platform_settings` (contoh: `min_topup_usd`, `min_topup_credits`). Gunakan fallback yang selaras (`$1.00 USD = 100 BVcredit`) dan baca nilai sebenar dari DB pada runtime.
- Jangan hardcode teks lama (`$10.00`, `1,000 BVcredit`, `"No charges are made — top-up orders are verified manually by an admin."`) di UI wallet, borang, atau halaman lain. Gunakan teks konsisten dengan alur crypto/NOWPayments.
- Pastikan formatter mata wang/kredit tidak menghasilkan simbol `$` berganda. Gunakan `Intl.NumberFormat({ style: "currency", currency: "USD" })` sekali sahaja untuk nilai USD; nilai BVcredit ditunjukkan tanpa awalan `$`.
- Endpoint pembayaran/transfer hanya boleh dipanggil melalui server route (Next.js App Router) dengan autentikasi; jangan ekspos secret provider atau service-role key ke klien.

## Verification Workflow (sebelum commit & deploy)
1. Jalankan `npx tsc --noEmit` — pastikan tiada kesilapan TypeScript.
2. Jalankan `npm run build` — pastikan build Next.js lulus.
3. Ringkaskan sebarang migrasi DB yang diperlukan (contoh: `supabase/migrations/20261225100000_reduce_min_topup_to_1_usd.sql`) dan apply ke production melalui `npx supabase db push --remote --yes` (atau arahan SQL di Supabase SQL Editor jika tiada akses CLI).
4. Commit ke `main` dan deploy dengan `vercel --prod`.

## File yang dikecualikan daripada commit
- `laporan-blackvant.md` dan `status-live.md` dikecualikan daripada `git add` / commit, kecuali diminta secara eksplisit oleh pengguna.

