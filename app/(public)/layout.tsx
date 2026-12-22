import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { TickerTape } from "@/components/TickerTape";
import { getUser } from "@/lib/auth/session";
import { getQuotes } from "@/lib/providers";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [quotes, user] = await Promise.all([getQuotes(), getUser()]);
  return (
    <>
      <Navbar isAuthenticated={!!user} />
      <TickerTape quotes={quotes} />
      <main id="main-content" className="min-w-0 w-full max-w-full overflow-x-clip">
        {children}
      </main>
      <Footer />
    </>
  );
}
