import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MembersShell } from "@/components/members/MembersShell";
import { displayName, getProfile, getUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: {
    default: "Members Terminal",
    template: "%s · Members · BlackVant",
  },
  description: "BlackVant members terminal.",
  robots: { index: false, follow: false },
};

export default async function MembersLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");

  const profile = await getProfile();
  const name = displayName(user, profile);
  const email = user.email ?? "";

  const supabase = await createClient();
  const { data: wallet } = await supabase
    .from("wallets")
    .select("balance_credits")
    .eq("user_id", user.id)
    .maybeSingle();

  const credits = Number(wallet?.balance_credits ?? 0);

  return (
    <MembersShell name={name} email={email} credits={credits}>
      {children}
    </MembersShell>
  );
}
