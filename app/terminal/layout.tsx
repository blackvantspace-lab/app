import { createClient } from "@/lib/supabase/server";
import { displayName, getProfile, getUser, isAdminUser } from "@/lib/auth/session";
import { getQuote } from "@/lib/market";
import { TerminalWorkspace } from "@/components/terminal/TerminalWorkspace";

export default async function TerminalLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  let name = "Guest";
  let email = "";
  let credits = 0;
  let analysisCredits = 0;
  let isAdmin = false;
  const initialQuote = await getQuote("BTCUSD");

  if (user) {
    const profile = await getProfile();
    name = displayName(user, profile);
    email = user.email ?? "";
    isAdmin = isAdminUser(user, profile);
    const supabase = await createClient();
    const { data: wallets } = await supabase
      .from("wallets")
      .select("wallet_type, balance_credits")
      .eq("user_id", user.id)
      .in("wallet_type", ["main", "analysis"]);
    for (const wallet of wallets ?? []) {
      const balance = Number(wallet.balance_credits ?? 0);
      if (wallet.wallet_type === "main") credits = balance;
      else if (wallet.wallet_type === "analysis") analysisCredits = balance;
    }
  }

  return (
    <TerminalWorkspace
      isAuthenticated={!!user}
      name={name}
      email={email}
      credits={credits}
      analysisCredits={analysisCredits}
      isAdmin={isAdmin}
      initialDataMode={initialQuote?.dataMode ?? "demo"}
    />
  );
}