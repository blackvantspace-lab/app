import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MembersShell } from "@/components/members/MembersShell";
import { displayName, getProfile, getUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: {
    default: "Members Area",
    template: "%s · Members Area · BlackVant",
  },
  description: "BlackVant Members Area.",
  robots: { index: false, follow: false },
};

export default async function MembersLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");

  const profile = await getProfile();
  const name = displayName(user, profile);
  const email = user.email ?? "";

  const supabase = await createClient();
  const { data: wallets } = await supabase
    .from("wallets")
    .select("wallet_type, balance_credits")
    .eq("user_id", user.id);

  const mainWallet = (wallets ?? []).find((w) => w.wallet_type === "main");
  const analysisWallet = (wallets ?? []).find((w) => w.wallet_type === "analysis");
  const credits = Number(mainWallet?.balance_credits ?? 0);
  const analysisCredits = Number(analysisWallet?.balance_credits ?? 0);

  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const isAdmin =
    profile?.role === "admin" || adminEmails.includes(email.toLowerCase());

  return (
    <MembersShell name={name} email={email} credits={credits} analysisCredits={analysisCredits} isAdmin={isAdmin}>
      {children}
    </MembersShell>
  );
}
