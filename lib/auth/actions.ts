"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { normalizeReferralCode, REFERRAL_COOKIE_NAME } from "@/lib/affiliate/utils";

export type AuthState = { error?: string; message?: string };

function asString(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

async function origin(): Promise<string> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) return `${proto}://${host}`;
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = asString(formData.get("email")).toLowerCase();
  const password = asString(formData.get("password"));
  const next = asString(formData.get("next")) || "/members";
  const safeNext = next.startsWith("/") ? next : "/members";
  if (!email || !password) return { error: "Email and password are required." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  redirect(safeNext);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const fullName = asString(formData.get("fullName"));
  const email = asString(formData.get("email")).toLowerCase();
  const password = asString(formData.get("password"));
  const confirm = asString(formData.get("confirm"));

  if (!fullName || !email || !password) return { error: "All fields are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirm) return { error: "Passwords do not match." };

  let refCode = normalizeReferralCode(asString(formData.get("refCode")));
  if (!refCode) {
    const jar = await cookies();
    refCode = normalizeReferralCode(jar.get(REFERRAL_COOKIE_NAME)?.value);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: refCode ? { full_name: fullName, ref_code: refCode } : { full_name: fullName },
      emailRedirectTo: `${await origin()}/auth/callback?next=/members`,
    },
  });
  if (error) return { error: error.message };

  // If email confirmations are disabled, a session is returned and we can go straight in.
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/members");
  }

  return { message: "Account created. Check your email to confirm your account, then sign in." };
}

export async function forgotPassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = asString(formData.get("email")).toLowerCase();
  if (!email) return { error: "Email is required." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await origin()}/auth/callback?next=/members/profile`,
  });
  // Do not reveal whether the email exists.
  if (error) return { error: "Unable to send reset email right now. Please try again." };

  return { message: "If an account exists for that email, a password reset link has been sent." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

export type PasswordState = { error?: string; message?: string };

export async function updatePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const newPassword = String(formData.get("newPassword") ?? "").trim();
  const confirm = String(formData.get("confirmPassword") ?? "").trim();
  if (!newPassword || !confirm) return { error: "All password fields are required." };
  if (newPassword.length < 8) return { error: "New password must be at least 8 characters." };
  if (newPassword !== confirm) return { error: "Passwords do not match." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: error.message };

  revalidatePath("/members/settings", "layout");
  return { message: "Password updated successfully." };
}
