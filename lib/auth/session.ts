import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  full_name: string | null;
  created_at: string;
  updated_at: string;
  role?: "admin" | "user";
};

export async function getUser(): Promise<User | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return null;
  // Claims are verified by getClaims(); fetch the full user record for profile metadata.
  const { data: userData } = await supabase.auth.getUser();
  return userData.user ?? null;
}

export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0);
  return adminEmails.includes(email.trim().toLowerCase());
}

export function isAdminUser(user: User, profile: Profile | null): boolean {
  return profile?.role === "admin" || isAdminEmail(user.email);
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  const profile = await getProfile();
  if (isAdminUser(user, profile)) return user;
  // Not admin → redirect to members dashboard
  redirect("/members");
}

export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, created_at, updated_at, role")
    .eq("id", user.id)
    .maybeSingle();
  return (data as Profile | null) ?? null;
}

export function displayName(user: User, profile: Profile | null): string {
  const fromProfile = profile?.full_name?.trim();
  if (fromProfile) return fromProfile;
  const meta = (user.user_metadata?.full_name as string | undefined)?.trim();
  if (meta) return meta;
  return user.email?.split("@")[0] ?? "Member";
}
