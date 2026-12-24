import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing use of BlackVant Space, BVcredit PAYG pricing, the Terminal workspace, AI Analyst and BVsmart products.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of Service"
      intro="These Terms of Service govern your access to and use of BlackVant — AI Market Intelligence, operated by BlackVant Space at blackvant.space."
      updated="December 22, 2026"
    >
      <LegalSection title="1. Acceptance and eligibility">
        <p>
          By creating an account or using BlackVant, you agree to these Terms, our{" "}
          <Link href="/privacy" className="text-mint hover:underline">
            Privacy Policy
          </Link>{" "}
          and our{" "}
          <Link href="/risk-disclosure" className="text-mint hover:underline">
            Risk Disclosure
          </Link>
          . You must be legally able to enter into a binding agreement in your jurisdiction and use the service only for
          lawful, personal or internal business research purposes.
        </p>
      </LegalSection>

      <LegalSection title="2. Accounts and acceptable use">
        <ul className="list-disc space-y-2 pl-5">
          <li>Provide accurate account information and keep your credentials secure.</li>
          <li>Do not share accounts, attempt to access other users&apos; data, scrape restricted routes, or interfere with service security or availability.</li>
          <li>Do not use BlackVant for market manipulation, unlawful financial activity, spam, or infringement of third-party rights.</li>
          <li>We may suspend or terminate accounts that violate these Terms or create security, legal or operational risk.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. BVcredit and PAYG pricing">
        <p>
          BlackVant uses BVcredit as a usage unit: <strong className="text-fg">1 USD = 100 BVcredit</strong>. PAYG
          features include AI Analyst messages (5 BVcredit), Screener Export (10 BVcredit) and Save Analysis
          (2 BVcredit). BVcredit is a service usage credit, not money, a deposit, an investment or a security, and has
          no cash value outside the platform. Top-ups, transfers and withdrawals are subject to account checks and
          availability; payment features may be limited or unavailable in some regions.
        </p>
      </LegalSection>

      <LegalSection title="4. Terminal, market data and AI Analyst">
        <p>
          The Terminal workspace is available as a public workspace for guests and as a Member Terminal for signed-in users.
          Market data is clearly labelled as <strong className="text-fg">LIVE DATA</strong>,{" "}
          <strong className="text-fg">DELAYED DATA</strong> or <strong className="text-fg">INDICATIVE DATA</strong> depending
          on instrument and feed availability. Feeds are routed by the BlackVant engine and may be delayed, incomplete,
          interrupted or simulated. AI Analyst outputs and 7-factor signals are generated from price data by a rules-based
          engine and are illustrative and educational only.
        </p>
      </LegalSection>

      <LegalSection title="5. No financial advice">
        <p>
          BlackVant does not provide investment, financial, tax, legal or trading advice, portfolio management, or a
          solicitation to buy or sell any instrument. You are solely responsible for your research, decisions and risk.
          Always consult a licensed professional where appropriate.
        </p>
      </LegalSection>

      <LegalSection title="6. BVsmart products">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-fg">BVsmart Analysis — Live (PAYG)</strong>: pay-as-you-go research tools funded from
            the BVsmart Analysis wallet.
          </li>
          <li>
            <strong className="text-fg">BVsmart Plug-in — Early Access / Beta</strong>: a broker plug-in in Early Access /
            Beta. Hybrid pricing in BVcredit: session activation 50 BVcredit / week, 5 BVcredit per automated trade, and a
            15% profit-share bonus on net profits (only when profitable), charged from the BVsmart Plug-in wallet.
            Features may change during beta.
          </li>
          <li>
            <strong className="text-fg">BVsmart Trading — Early Access / Managed Pilot</strong>: a managed pilot with an
            admin-defined profit-share percentage. Principal, profit share and PnL history are recorded in BVcredit.
            Access is subject to eligibility and regional restrictions. Managed trading involves substantial risk and is
            not available in all jurisdictions. No fixed or guaranteed return is promised.
          </li>
        </ul>
        <p className="text-xs text-faint">
          Access subject to eligibility and regional restrictions. Managed trading involves substantial risk. Not
          available in all jurisdictions.
        </p>
      </LegalSection>

      <LegalSection title="7. Intellectual property and availability">
        <p>
          BlackVant branding, interface, engine methodology and original content belong to BlackVant Space or its
          licensors. We grant you a limited, revocable, non-transferable right to use the service for its intended
          purpose. We may modify, suspend or discontinue features and do not guarantee uninterrupted or error-free
          availability.
        </p>
      </LegalSection>

      <LegalSection title="8. Disclaimers and limitation of liability">
        <p>
          The service is provided on an &ldquo;as available&rdquo; basis. To the fullest extent permitted by law, BlackVant
          Space is not liable for indirect, incidental, consequential or trading losses arising from use of the service
          or reliance on its analysis, signals, data or AI outputs. Nothing in these Terms excludes liability that cannot
          lawfully be excluded.
        </p>
      </LegalSection>

      <LegalSection title="9. Changes and contact">
        <p>
          We may update these Terms; continued use after changes means you accept the revised Terms. For questions,
          contact{" "}
          <a href="mailto:support@blackvant.space" className="font-medium text-mint hover:underline">
            support@blackvant.space
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
