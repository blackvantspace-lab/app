/**
 * Public Supabase env vars (safe for browser).
 * Supports both new publishable keys (sb_publishable_...) and legacy anon JWT keys (eyJ...).
 * Never use a secret/service-role key here.
 */
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing Supabase env vars. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY).",
    );
  }

  // Guard against accidentally using a secret key in public client code.
  if (key.startsWith("sb_secret_") || key.includes("service_role")) {
    throw new Error(
      "Invalid Supabase public key. Use a publishable (sb_publishable_...) or anon key, not a secret/service_role key.",
    );
  }

  return { url, key };
}
