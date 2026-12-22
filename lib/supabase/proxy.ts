import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";
import { normalizeReferralCode, REFERRAL_COOKIE_NAME } from "@/lib/affiliate/utils";

async function resolveCookieDays(): Promise<number> {
  const fallback = Number(process.env.AFFILIATE_COOKIE_DAYS ?? 30);
  const safeFallback = Number.isFinite(fallback) && fallback >= 1 ? Math.floor(fallback) : 30;
  try {
    const { url, key } = getSupabaseEnv();
    const res = await fetch(
      `${url}/rest/v1/affiliate_settings?select=cookie_days&id=eq.1&limit=1`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: "no-store",
      },
    );
    if (!res.ok) return safeFallback;
    const rows = (await res.json()) as Array<{ cookie_days?: number }>;
    const days = Number(rows?.[0]?.cookie_days);
    return Number.isFinite(days) && days >= 1 ? Math.min(Math.floor(days), 365) : safeFallback;
  } catch {
    return safeFallback;
  }
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  // Referral attribution cookie: /register?ref=CODE (or any ?ref=) -> bv_ref
  const refCode = normalizeReferralCode(request.nextUrl.searchParams.get("ref"));
  let cookieDays = Number(process.env.AFFILIATE_COOKIE_DAYS ?? 30);
  if (!Number.isFinite(cookieDays) || cookieDays < 1) cookieDays = 30;
  if (refCode) {
    cookieDays = await resolveCookieDays();
  }
  const withRefCookie = (response: NextResponse) => {
    if (refCode) {
      response.cookies.set({
        name: REFERRAL_COOKIE_NAME,
        value: refCode,
        path: "/",
        maxAge: Math.min(Math.floor(cookieDays), 365) * 24 * 60 * 60,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:" || process.env.NODE_ENV === "production",
        httpOnly: false,
      });
    }
    return response;
  };

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const { url, key } = getSupabaseEnv();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([key, value]) =>
          supabaseResponse.headers.set(key, value),
        );
      },
    },
  });

  // Do not run code between createServerClient and
  // supabase.auth.getClaims(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getClaims() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const path = request.nextUrl.pathname;
  const isMembers = path.startsWith("/members");
  const isAuthPage =
    path === "/login" || path === "/register" || path === "/forgot-password";

  // Protect members area: unauthenticated -> login.
  if (!user && isMembers) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", path);
    return withRefCookie(NextResponse.redirect(redirectUrl));
  }

  // Authenticated users don't need auth pages -> members dashboard.
  if (user && isAuthPage) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/members";
    redirectUrl.search = "";
    return withRefCookie(NextResponse.redirect(redirectUrl));
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  return withRefCookie(supabaseResponse);
}
