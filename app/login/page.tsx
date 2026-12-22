import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { getUser } from "@/lib/auth/session";
import { normalizeReferralCode, REFERRAL_COOKIE_NAME } from "@/lib/affiliate/utils";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your BlackVant members terminal to manage BVcredit wallets, analysis tools and settings.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: false },
  openGraph: {
    title: "Sign in | BlackVant",
    description: "Sign in to your BlackVant members terminal.",
    url: "https://www.blackvant.space/login",
    siteName: "BlackVant",
    type: "website",
  },
  twitter: { card: "summary", title: "Sign in | BlackVant", description: "Sign in to your BlackVant members terminal." },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; ref?: string }>;
}) {
  const user = await getUser();
  if (user) redirect("/members");

  const { next, error, ref } = await searchParams;
  const nextPath = next && next.startsWith("/") ? next : "/members";
  const jar = await cookies();
  const refCode =
    normalizeReferralCode(ref) ?? normalizeReferralCode(jar.get(REFERRAL_COOKIE_NAME)?.value);
  return <LoginForm nextPath={nextPath} error={error} refCode={refCode} />;
}
