import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How BlackVant Space collects, uses, stores and protects account data, referral cookies, wallet records and support communications.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="This Privacy Policy explains what information BlackVant Space collects when you use blackvant.space, why we collect it, and the choices available to you."
      updated="December 22, 2026"
    >
      <LegalSection title="1. Who we are">
        <p>
          BlackVant — AI Market Intelligence is operated by BlackVant Space and available at blackvant.space. For privacy
          requests or questions, contact{" "}
          <a href="mailto:support@blackvant.space" className="font-medium text-mint hover:underline">
            support@blackvant.space
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="2. Information we collect">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-fg">Account data</strong> — name, email address, authentication identifiers and
            profile details you provide when creating a BlackVant account.
          </li>
          <li>
            <strong className="text-fg">Wallet and usage records</strong> — BVcredit balances, wallet ledger entries,
            top-up and withdrawal requests, affiliate referral records and AI Analyst usage needed to operate the service.
          </li>
          <li>
            <strong className="text-fg">Support communications</strong> — messages you send to support@blackvant.space.
          </li>
          <li>
            <strong className="text-fg">Technical and security data</strong> — basic request logs, device/browser
            information and cookie identifiers used to keep the service secure and reliable.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. How we use information">
        <p>
          We use this information to create and secure your account, provide the Members Area, wallet and BVsmart tools,
          route and display market analysis, process referral links, prevent abuse, respond to support requests, comply
          with legal obligations, and improve the reliability and usability of BlackVant. We do not sell your personal
          information.
        </p>
      </LegalSection>

      <LegalSection title="4. Service providers">
        <p>
          BlackVant relies on trusted infrastructure providers to operate the service, including Supabase for
          authentication, database and account storage, Vercel for application hosting, Resend where configured for
          transactional email delivery, and market-data feeds routed by the BlackVant engine. These providers process
          information only as needed to deliver their services to BlackVant.
        </p>
      </LegalSection>

      <LegalSection title="5. Cookies and referral tracking">
        <p>
          We use essential cookies for authentication and session security. When you visit through an affiliate link, we
          may store a referral cookie (for example, the BlackVant referral cookie) so that a valid referral can be
          attributed to the referring partner. You can clear or block cookies in your browser, though essential sign-in
          features may stop working. The community preview may store posts and display preferences locally in your browser.
        </p>
      </LegalSection>

      <LegalSection title="6. Retention and security">
        <p>
          We retain account and wallet records for as long as your account is active or as required for legitimate
          business, security and legal purposes. We apply reasonable technical and organisational safeguards, including
          server-side access controls and restricted use of service keys. No online service can guarantee absolute
          security.
        </p>
      </LegalSection>

      <LegalSection title="7. Your choices and rights">
        <p>
          You may request access to, correction of, or deletion of your personal information, or object to certain
          processing, by contacting{" "}
          <a href="mailto:support@blackvant.space" className="font-medium text-mint hover:underline">
            support@blackvant.space
          </a>
          . We may need to verify your identity before acting on a request. Some records may be retained where required
          by law or to resolve disputes.
        </p>
      </LegalSection>

      <LegalSection title="8. Children and international use">
        <p>
          BlackVant is not directed to children and is not intended for use where prohibited by local law. If you access
          the service from outside the operator&apos;s region, your information may be processed in other jurisdictions
          where our service providers operate.
        </p>
      </LegalSection>

      <LegalSection title="9. Changes and related pages">
        <p>
          We may update this Privacy Policy as the service evolves. Material changes will be reflected on this page with
          an updated date. See also our{" "}
          <Link href="/terms" className="text-mint hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/risk-disclosure" className="text-mint hover:underline">
            Risk Disclosure
          </Link>
          .
        </p>
        <p className="text-xs text-faint">Canonical page: {SITE_URL}/privacy</p>
      </LegalSection>
    </LegalPage>
  );
}
