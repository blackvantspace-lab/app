import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getUser } from "@/lib/auth/session";
import { normalizeReferralCode, REFERRAL_COOKIE_NAME } from "@/lib/affiliate/utils";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your BlackVant members account.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const user = await getUser();
  if (user) redirect("/members");

  const { ref } = await searchParams;
  const jar = await cookies();
  const refCode =
    normalizeReferralCode(ref) ?? normalizeReferralCode(jar.get(REFERRAL_COOKIE_NAME)?.value);
  return <RegisterForm initialRef={refCode} />;
}
