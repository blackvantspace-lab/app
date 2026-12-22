import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ChangePasswordForm } from "@/components/members/ChangePasswordForm";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password for your BlackVant members account.",
  alternates: { canonical: "/reset-password" },
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Choose a new password"
      subtitle="Enter and confirm a new password for your BlackVant account. Passwords must be at least 8 characters."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-medium text-mint hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      <ChangePasswordForm />
    </AuthShell>
  );
}
