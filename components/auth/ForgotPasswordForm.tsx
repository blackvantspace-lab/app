"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotPassword, type AuthState } from "@/lib/auth/actions";
import { AuthShell, Field, FormAlert } from "./AuthShell";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(forgotPassword, {});

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Reset your password"
      subtitle="Enter your email and we’ll send you a secure link to set a new password."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-medium text-mint hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      <form action={action} className="space-y-4">
        <FormAlert error={state.error} message={state.message} />
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
        <button type="submit" disabled={pending} className="btn btn-primary w-full !py-3 disabled:opacity-60">
          {pending ? "Sending link…" : "Send reset link"}
        </button>
      </form>
    </AuthShell>
  );
}
