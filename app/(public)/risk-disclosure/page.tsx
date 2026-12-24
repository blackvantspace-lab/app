import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { RISK_DISCLAIMER } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Risk Disclosure",
  description:
    "Full risk disclosure for BlackVant market data, algorithmic signals, AI Analyst, BVsmart Plug-in and Managed Pilot products.",
  alternates: { canonical: "/risk-disclosure" },
};

export default function RiskDisclosurePage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Risk Disclosure"
      intro="Trading and investing involve substantial risk. Read this disclosure carefully before using BlackVant's analysis, Terminal workspace or BVsmart products."
      updated="December 22, 2026"
    >
      <LegalSection title="Risk Disclaimer">
        <p className="rounded-xl border border-line bg-white/[0.02] p-4 text-fg">{RISK_DISCLAIMER}</p>
      </LegalSection>

      <LegalSection title="Market and leverage risk">
        <p>
          Prices can move rapidly and unpredictably. Forex, crypto, equities and leveraged products can lose value
          quickly, including loss of your entire capital or more where leverage applies. Past performance and simulated
          results do not predict future outcomes.
        </p>
      </LegalSection>

      <LegalSection title="Market data limitations">
        <p>
          Feeds may be <strong className="text-fg">live</strong>, <strong className="text-fg">delayed</strong> or{" "}
          <strong className="text-fg">indicative reference</strong> data depending on instrument and availability. Delayed or
          simulated prices may not reflect the current market. Technical failures, outages and market feed interruptions
          can occur. Always verify prices and execution conditions with your broker or exchange.
        </p>
      </LegalSection>

      <LegalSection title="Algorithmic and AI limitations">
        <p>
          BlackVant&apos;s 7-factor scores, signals, risk levels and AI Analyst responses are rules-based educational
          tools built from historical price data. They can be wrong, incomplete or unsuitable for your circumstances and
          do not consider your financial situation, objectives or risk tolerance. They are not personalised advice.
        </p>
      </LegalSection>

      <LegalSection title="BVsmart Plug-in and Managed Pilot">
        <p>
          BVsmart Plug-in is an Early Access / Beta tool with hybrid pricing in BVcredit: session activation 50 BVcredit
          / week, 5 BVcredit per automated trade, and a 15% profit-share bonus on net profits (only when profitable).
          BVsmart Trading is an Early Access / Managed Pilot with an admin-defined profit-share percentage. Access is
          subject to eligibility and regional restrictions. Managed trading involves substantial risk and is not
          available in all jurisdictions. No profit, return or capital protection is guaranteed.
        </p>
        <p className="text-xs text-faint">
          Access subject to eligibility and regional restrictions. Managed trading involves substantial risk. Not
          available in all jurisdictions.
        </p>
      </LegalSection>

      <LegalSection title="Responsible research">
        <p>
          Only use capital you can afford to lose, understand each instrument, test any strategy in paper-trading conditions, and
          seek advice from a licensed professional where appropriate. See also our{" "}
          <Link href="/terms" className="text-mint hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-mint hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
