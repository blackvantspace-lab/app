import { TerminalShell } from "@/components/terminal/TerminalShell";
import { createClient } from "@/lib/supabase/server";
import { displayName, getProfile, getUser, isAdminUser } from "@/lib/auth/session";

export default async function TerminalLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  let name = "Guest";
  let email = "";
  let credits = 0;
  let isAdmin = false;

  if (user) {
    const profile = await getProfile();
    name = displayName(user, profile);
    email = user.email ?? "";
    isAdmin = isAdminUser(user, profile);
    const supabase = await createClient();
    const { data: wallet } = await supabase
      .from("wallets")
      .select("balance_credits")
      .eq("user_id", user.id)
      .eq("wallet_type", "main")
      .maybeSingle();
    credits = Number(wallet?.balance_credits ?? 0);
  }

  return (
    <TerminalShell
      isAuthenticated={!!user}
      name={name}
      email={email}
      credits={credits}
      isAdmin={isAdmin}
    >
      {children}
    </TerminalShell>
  );
}
