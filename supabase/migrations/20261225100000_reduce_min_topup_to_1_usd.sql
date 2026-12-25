-- Kurangkan minimum top-up daripada $10.00 USD (1,000 BVcredit) kepada $1.00 USD (100 BVcredit).
-- Unit tetap tidak bertukar: 1 USD = 100 BVcredit.
-- Apply ini pada platform_settings (baris tunggal id = 1) melalui service_role / SQL Editor Supabase.
update public.platform_settings
set min_topup_usd = 1.00,
    min_topup_credits = 100,
    updated_at = now()
where id = 1;
