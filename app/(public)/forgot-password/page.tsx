import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { getUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Request a secure password reset link for your BlackVant members account.",
  alternates: { canonical: "/forgot-password" },
  robots: { index: false, follow: false },
  openGraph: {
    title: "Reset password | BlackVant",
    description: "Request a secure password reset link for your BlackVant account.",
    url: "https://www.blackvant.space/forgot-password",
    siteName: "BlackVant",
    type: "website",
  },
  twitter: { card: "summary", title: "Reset password | BlackVant", description: "Request a secure password reset link." },
};

export default async function ForgotPasswordPage() {
  const user = await getUser();
  if (user) redirect("/members");
  return <ForgotPasswordForm />;
}
