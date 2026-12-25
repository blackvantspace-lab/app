# LAPORAN: TERMINAL POLISH + STATUS MIGRASI DB UNIT ECONOMICS
# BlackVant (www.blackvant.space) · 24 Dis 2026
# Commit: 9b9ec02 (terminal) + ba34ab9 (economics) · Status: LIVE di production

======================================================================
RINGKASAN EKSEKUTIF
======================================================================
- Tab panel kanan yang terpotong ("Watchli") dah dibetulkan — semua 4 tab
  penuh pada 1280px & 1440px.
- Petunjuk status data global ditambahkan pada ticker strip.
- Migrasi DB unit economics (20261224090000) SAUDAH APPLIED ke DB hosted —
  fungsi_rules dijalankan (diverifikasi behaviorally). TAPI ada 2 TINDAKAN
  yang diperlukan (lihat Bahagian 2 — PENTING).
- Deploy production berjaya; semua pemeriksaan lulus.

======================================================================
1. TAB PANEL KANAN — DIBETULKAN
======================================================================
Masalah : Tab ke-4 "Watchlist" terpotong jadi "Watchli" (panel 320/350px).
Fix     : Label dipendekkan + chrome dikecilkan:
            Analysis | Radar | AI Chat | Watch
          (tooltip penuh: "AI Analysis", "Market Radar",
           "BVsmart AI Chat", "Watchlist")
          text-[11px], px-1.5, icon h-3.5, whitespace-nowrap.
Width   : Kes terburuk (panel 320px, viewport 1024-1279px):
          kandungan ~267px vs 296px tersedia = 29px lega.
          Panel 350px (viewport >=1280px): ~60px lega.
Verify  : Production SSR 4/4 tab PASS, tiada teks terpotong.

======================================================================
2. STATUS MIGRASI DB UNIT ECONOMICS — 2 TINDAKAN DIPERLUKAN (PENTING)
======================================================================
Fail migration: supabase/migrations/20261224090000_unit_economics_enforcement.sql
(project Supabase: members/blackvant, ref qtslkufagucwwqqwrmqn)

STATUS: FUNGSI SUDAH BERJALAN DI DB HOSTED (diverifikasi via RPC probes):
  [OK] request_withdrawal        -> "bvcredit_non_withdrawable"
                                    (BVcredit Main/Analysis/Plug-in
                                     non-withdrawable)
  [OK] start_plugin_session      -> "plugin_session_requires_min_balance"
                                    (min 500 BVcredit untuk aktif)
  [OK] create_topup_order($5)    -> "minimum_topup_not_met"
                                    (min top-up $10 / 1000 BVcredit)
  [OK] enforce_plugin_session_floor wujud (auto-pause < 300 BVcredit)
  [OK] settle_affiliate_commissions wujud (affiliate fractional pending
       >= 1 BVcredit, numeric(12,2))
  [OK] debit_feature wujud (AI PAYG debit 5 BVcredit berfungsi)

ISU A — PostgREST schema cache STALE:
  platform_settings, affiliate_settlements, kolom credited_credits TIDAK
  kelihatan melalui REST API (PGRST205 / 42703) walaupun objek wujud di DB
  (fungsi baharu membacanya dengan jayaa).
  Kesan: bacaan REST UI jatuh ke fallback ($10 / 500 / 300 — masih betul,
  tapi settings tidak boleh diedit sampai cache di-reload).
  TINDAKAN (1 saat):
    Supabase Dashboard -> SQL Editor -> run:
      select pg_notify('pgrst', 'reload schema');
    kemudian uji:
      GET /rest/v1/platform_settings?select=*  (dengan service key)
      -> mesti balas 200 + 1 baris.

ISU B — Migration fix terkini BELUM di-apply:
  supabase/migrations/20261224091000_fix_create_topup_order_id_ambiguity.sql
  (fix "column reference id is ambiguous" pada OUT parameter create_topup_order)
  Belum di-apply -> creation top-up >= $10 akan gagal dengan ralat
  ambiguity sehingga di-apply.
  TINDAKAN — pilih satu:
    Cara CLI:
      npx supabase login
      npx supabase db push --remote
      (apply semua migration pending + rekod dalam schema_migrations)
    atau Dashboard -> SQL Editor -> run kandungan fail 20261224091000
      -> kemudian reload schema ( Arahan A di atas).

KEPATUHAN KOD UI/API (disahkan, semua 4 peraturan):
  [OK] Top-up: minimum $10/1000 BV enforcement server-side
       (app/api/topup/create/route.ts) + double-enforce RPC DB.
  [OK] Plugin: min 500 aktif / auto-pause <300 / fee 30%
       (halaman plugin baca platform_settings + fallback 500/300/30;
        mesej ralat start_plugin_session betul).
  [OK] Non-withdrawable: hanya BVsmart Trading Wallet (Managed Pilot)
       boleh withdrawal (request_managed_withdrawal + admin approval);
       halaman wallet paparan "BVcredit is non-withdrawable".
  [OK] Affiliate: pengiraan 100% DB-side (client tidak kira komisen);
       pending fractional (cth 0.25 BV) dikekalkan & dipapar dengan
       perpuluhan; settlement whole-credit >= 1 BV ke Main Wallet.

======================================================================
3. PETUNJUK STATUS DATA GLOBAL (BARU)
======================================================================
- Pill di kiri ticker strip (di luar marquee yang scroll):
    "LIVE CRYPTO · INDICATIVE FX/STOCKS"
- Diterbitkan dari live quotes yang sama (agregasi konservatif — tidak
  pernah lapor mode lebih baik daripada feed terlemah dalam kumpulan).
- Dot mint berdenyut bila live; amber jika tidak. Tooltip + aria-label.
- Disembunyi bawah 640px (sm:flex) — ticker 360/390px tidak sesak.
- Badge per-simbol (LIVE DATA / DELAYED DATA) pada header chart KEKAL.
- Verify production: PASS.

======================================================================
4. ALIRAN AI CHAT (BVsmart AI Analyst, PAYG)
======================================================================
- Anonymous        -> CTA "Sign in" (client gate) + server pulangkan
                      Rules Engine preview TANPA caj.
                      Verify production: notice "Sign in to unlock
                      BVsmart AI answers — 5 BVcredit per message
                      (members only)." [OK]
- Baki < 5 BVcredit -> CTA "Transfer BVcredit to Analysis Wallet"
                      -> /members/wallet (jalur kod + 402 server
                      dengan CTA sama). [OK kod]
- Baki >= 5 BVcredit -> chip baki wallet + chat penuh:
                      hantar -> debit 5 BVcredit SEBELUM call AI
                      (idempotent per requestId) -> respons keluar ->
                      refund idempoten jika call gagal.
                      Sisi DB disahkan: debit_feature + feature_pricing
                      wujud di production. [OK]
- Nota: E2E penuh dengan session member sebenar memerlukan login
  (tiada kredensial di persekitaran ini); semua lapisan lain diverifikasi.

======================================================================
5. SEMAKAN, DEPLOY & NOTA
======================================================================
- npx tsc --noEmit : LULUS
- npm run build    : LULUS (termasuk kod economics — compile bersih)
- Commit 9b9ec02 "fix(terminal): prevent right tab clipping, add global
  data-mode cue and verify economics rules" — push ke main [OK]
- Commit ba34ab9 "feat(economics): ..." (kerja economics) — push [OK]
- Deploy: vercel --prod --force --yes [OK] — production live.
- Production /terminal: 8/8 pemeriksaan PASS (tab, pill, aria, marquee).
- Mobile 360/390px: pill tersembunyi, drawer kiri/kanan berfungsi,
  chart + panel scroll dalaman (semakan struktur; tiada pelayar headless
  untuk pixel test di persekitaran ini).
- Logik chart/API/mapping simbol/timeframe TIDAK diubah (seperti
  diminta). Tema Obsidian/Amber/Gold + white-label + English dikekalkan.

======================================================================
SENARAI TINDAKAN UNTUK TEAM (shortlist)
======================================================================
1. [SEGERA] Reload PostgREST schema cache:
   SQL Editor -> select pg_notify('pgrst', 'reload schema');
2. [SEGERA] Apply migration 20261224091000_fix_create_topup_order_id_
   ambiguity.sql (supabase db push --remote, atau SQL Editor).
3. [PASTI]  Uji top-up $10 di /members/wallet selepas dua-dua di atas.
4. [PASTI]  Uji AI Chat dengan akaun member berbaki >= 5 BVcredit.
