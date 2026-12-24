# Laporan Task B1 — Unit Economics, BVcredit Non-Withdrawable & Affiliate Rules

**Tarikh:** 24 Disember 2026
**Project:** BlackVant (app) — Production
**Commit:** `ba34ab9` (branch `main`)
**Deployment:** Vercel Production `app-bsd8ohscn-blackvantspace-lab.vercel.app` → https://www.blackvant.space (status: Ready)
**DB:** Supabase project `qtslkufagucwwqqwrmqn` (members/blackvant) — 2 migration telah applied

---

## 1. Ringkasan

Semua peraturan ekonomi unit yang diluluskan kini di-kod dan dikuatkuasakan di **database (RPC)**, **API**, dan **UI**. Nilai pertukaran kekal **1 USD = 100 BVcredit**. Tiada perubahan pada auth/proxy, `/terminal`, `/markets`, struktur wallet 4 bucket, atau aliran debit/refund AI Analyst. Semua teks UI dalam English (white-label).

---

## 2. Peraturan yang Dikuatkuasakan

### 2.1 BVcredit Non-Withdrawable

- BVcredit dalam **Main / Analysis / Plug-in Wallet** adalah kredit kegunaan dalaman — **tidak boleh** ditukar kepada tunai/crypto.
- RPC `request_withdrawal` kini **disekat kekal** (return error `bvcredit_non_withdrawable`).
- `debit_wallet` menolak sebarang entry `withdrawal` melainkan dari wallet `trading` (error `withdrawals_only_from_trading_wallet`).
- `credit_wallet` menolak entry type `withdrawal` (credit untuk withdrawal tidak sah).
- Admin **tidak boleh** menandakan withdrawal request Main Wallet sebagai "paid" — hanya "rejected".
- Hanya **BVsmart Trading Wallet (Managed Pilot)** boleh buat permintaan pengeluaran melalui `request_managed_withdrawal` → jadual `managed_withdrawals` → kelulusan admin manual.
- Notis jelas dipaparkan di halaman Wallet, Trading dan Admin.

### 2.2 Minimum Top-Up — $10.00 USD = 1,000 BVcredit

- Jadual baharu `platform_settings` (single row): `min_topup_usd=10.00`, `min_topup_credits=1000`, `plugin_min_balance_credits=500`, `plugin_pause_balance_credits=300`, `plugin_profit_share_pct=30.00`.
- RPC `create_topup_order` menolak jumlah bawah minimum (error `minimum_topup_not_met`).
- API `POST /api/topup/create` divalidasi server-side (bawah minimum → HTTP 400 `BELOW_MINIMUM_TOPUP`).
- Borang UI top-up (baharu di halaman Wallet) ada validasi minimum + notis.
- Kelulusan top-up oleh admin juga menguatkuasakan minimum (order bawah 1,000 BV tidak boleh diluluskan).
- Nota: tiada caj automatik — order kekal `pending` sehingga admin sahkan (manual verification).

### 2.3 BVsmart Plug-in Wallet

- Sesi hanya boleh diaktifkan jika baki Plug-in Wallet **≥ 500 BVcredit ($5)** → RPC `start_plugin_session` (error `plugin_session_requires_min_balance` jika gagal).
- Auto-pause bila baki **< 300 BVcredit** → fungsi `enforce_plugin_session_floor`, dipanggil selepas `charge_plugin_fee` dan `transfer_between_wallets` (status sesi → `paused`).
- Fee **30% profit share** kekal ditolak dari Plug-in Wallet (kadar kini dari `platform_settings`, default 0.30).
- UI baharu: `PluginSessionPanel` — butang Start/Pause, senarai sesi, notis floor (auto-pause + CTA transfer/top-up).

### 2.4 Affiliate (semua dibayar dalam BVcredit ke Main Wallet perujuk)

| Sumber | Kadar | Contoh |
|---|---|---|
| Top-up | 10% | top-up 1,000 BV → 100 BV |
| AI usage | 5% | 5 BV → 0.25 BV |
| Plug-in fee | 20% | fee 300 BV → 60 BV |
| Trading fee | 20% | platform fee 300 BV → 60 BV |

- **Pecahan disimpan betul:** `affiliate_commissions.commission_credits` ditukar kepada `numeric(12,2)` + lajur baharu `credited_credits`. Komisen pecahan (cth 0.25 BV) disimpan sebagai status `pending` — **tiada bigint untuk pecahan**.
- **Penyelesaian (settlement):** `settle_affiliate_commissions` mengumpul pending sehingga jumlah **≥ 1.00 BV**, kemudian kredit **integer floor** ke Main Wallet perujuk dan tanda `credited`. Rekod setiap pembayaran dalam jadual `affiliate_settlements` dengan idempotency key unik (`aff:settle:<id>`).
- **Anti-abuse:** self-referral disekat (constraint + logik RPC), idempotency key unik setiap komisen (replay → ID sama, tiada kredit dua kali).
- `get_affiliate_summary` kini kembalikan jumlah numeric (2 decimal).
- UI Affiliate memaparkan nilai pecahan (cth +0.25) + notis peraturan settlement.

### 2.5 BVsmart Trading Pilot

- Kekal **Early Access / Managed Pilot**.
- Profit share per user ditetapkan admin (`managed_accounts.platform_share_pct`, default 30% platform / 70% user).
- Tiada jaminan prinsipal — notis ditambah di halaman Trading.
- PnL direkod manual oleh admin (aliran sedia ada `managed_pnl_entries` kekal).
- Withdrawal hanya dari Trading Wallet melalui `managed_withdrawals` + kelulusan admin manual. UI baharu: borang permintaan + sejarah di halaman Trading.

---

## 3. Perubahan Database (2 migration, Applied ke Production)

1. **`supabase/migrations/20261224090000_unit_economics_enforcement.sql`**
   - Jadual baru: `platform_settings`, `affiliate_settlements`.
   - `affiliate_commissions`: `commission_credits` → `numeric(12,2)`, lajur `credited_credits`, constraint bounds.
   - RPC baharu: `settle_affiliate_commissions`, `enforce_plugin_session_floor`, `start_plugin_session`, `pause_plugin_session`, `request_managed_withdrawal`.
   - RPC dikemas kini: `record_affiliate_commission` (numeric accrual + auto-settle), `get_affiliate_summary`, `debit_wallet`, `credit_wallet`, `create_topup_order` (minimum), `charge_plugin_fee` (rate dari settings + auto-pause), `transfer_between_wallets` (auto-pause), `request_withdrawal` (disekat).
2. **`supabase/migrations/20261224091000_fix_create_topup_order_id_ambiguity.sql`**
   - Fix bug latent: ambiguiti lajur `id` dalam `create_topup_order` (OUT parameter vs lajur jadual) — fungsi lama tidak akan pernah berjaya insert order.

---

## 4. Perubahan Application Code

**API:**

- `app/api/topup/create/route.ts` — daripada stub 501 kepada endpoint berfungsi: validasi auth, method (crypto/manual), minimum $10, panggil RPC `create_topup_order`, tiada caj automatik.

**Server Actions (`lib/members/actions.ts`):**

- `requestManagedWithdrawalAction` — permintaan withdrawal Trading Wallet.
- `startPluginSessionAction` / `pausePluginSessionAction` — kawalan sesi Plug-in.

**Admin (`lib/admin/actions.ts`):**

- `approveTopupAction`: enforce minimum 1,000 BV.
- `processWithdrawalRequestAction`: sekat "paid" untuk wallet bukan `trading`.
- `adjustAffiliateCommissionAction`: rekod `credited_credits` konsisten.
- Semua mesej Malay → English.

**Komponen UI baharu:**

- `components/members/TopupForm.tsx`
- `components/members/ManagedWithdrawalForm.tsx`
- `components/members/PluginSessionPanel.tsx`

**Halaman dikemas kini:** Wallet, Trading, Plugin, Affiliate, Admin, Members dashboard.

---

## 5. Pengujian (E2E ke Production DB — semua LULUS)

| Test | Jangkaan | Keputusan |
|---|---|---|
| `request_withdrawal` (sebarang wallet) | ditolak | ✅ `bvcredit_non_withdrawable` |
| Top-up $5 | ditolak | ✅ `minimum_topup_not_met` |
| Top-up $10 (user sebenar) | order pending 1,000 BV | ✅ |
| Komisen AI 5 BV × 5% | 0.25 BV pending (numeric) | ✅ |
| Kumpul 0.25+0.50+0.25 = 1.00 | kredit 1 BV integer ke Main + tanda credited | ✅ |
| Replay idempotency key sama | ID sama, tiada kredit dua kali | ✅ |
| Self-referral | tiada rekod (null) | ✅ |
| Start plugin session, baki < 500 | ditolak | ✅ `plugin_session_requires_min_balance` |
| Fee 30%: profit 1,000 BV | fee 300 BV, baki 5,000→4,700 | ✅ |
| Fee sehingga baki 200 (< 300) | sesi auto-`paused` | ✅ |
| Admin approve top-up + komisen 10% | 100 BV ke Main perujuk | ✅ |
| `tsc --noEmit` & `npm run build` | lulus | ✅ |
| Production smoke test | home 200, wallet 307→login, API 401 unauth | ✅ |

Semua user ujian (2 akaun throwaway) telah **dipadam** selepas test — data kaskad bersih (0 rekod tertinggal).

---

## 6. Nota Penting untuk Team

1. **Auth/claims:** RPC masih guna `auth.uid()` check — tiada perubahan model auth.
2. **`platform_settings`** adalah sumber tunggal untuk minimum top-up & had Plug-in — tukar nilai di jadual ini (service_role) tanpa deploy semula.
3. **Komisen pending** tidak hilang: settlement berlaku automatik setiap kali komisen baharu direkod; baki pecahan < 1.00 BV akan kekal pending sehingga cukup.
4. **Withdrawal legacy** (jadual `withdrawal_requests` wallet main) hanya boleh ditolak oleh admin — lajur `wallet_type` dihormati.
5. Supabase access token digunakan melalui env var sahaja — **tidak disimpan** dalam fail/repo.
6. Vercel CLI global (69.7.0) ada versi 69.10.0 — optional upgrade: `npm i -g vercel@latest`.

---

*Disediakan oleh: BlackVant engineering — 24 Dis 2026*