import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { createClient } from "@/lib/supabase/server";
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
  const rawRef = ref?.trim() || jar.get(REFERRAL_COOKIE_NAME)?.value?.trim() || "";
  const normalized = normalizeReferralCode(rawRef);

  let validRef: string | null = null;
  let invalidRef: string | null = null;

  if (rawRef) {
    if (normalized) {
      const supabase = await createClient();
      const { data: isValid } = await supabase.rpc("is_referral_code_valid", {
        p_code: normalized,
      });
      if (isValid === true) {
        validRef = normalized;
      } else {
        invalidRef = normalized;
      }
    } else {
      invalidRef = rawRef.slice(0, 16);
    }
  }

  return <RegisterForm initialRef={validRef} invalidRef={invalidRef} />;
}
