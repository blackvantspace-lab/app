import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { getUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Reset your BlackVant account password.",
};

export default async function ForgotPasswordPage() {
  const user = await getUser();
  if (user) redirect("/members");
  return <ForgotPasswordForm />;
}
