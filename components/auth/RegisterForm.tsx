"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type AuthState } from "@/lib/auth/actions";
import { AuthShell, Field, FormAlert } from "./AuthShell";
import { PasswordInput } from "@/components/ui/PasswordInput";

export function RegisterForm({
  initialRef = null,
  invalidRef = null,
}: {
  initialRef?: string | null;
  invalidRef?: string | null;
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});

  return (
    <AuthShell
      eyebrow="Members area"
      title="Create your BlackVant account"
      subtitle="Get access to the members terminal, AI analyst workspace, and your personal dashboard."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-mint hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form action={action} className="space-y-4">
        <FormAlert error={state.error} message={state.message} />
        {initialRef && (
          <div className="flex items-center gap-2 rounded-xl border border-mint/25 bg-mint/[0.08] px-3 py-2.5 text-xs text-mint">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-mint/15 text-[10px] font-bold">✓</span>
            <span>
              Referred by code: <span className="font-semibold tracking-wider">{initialRef}</span>
            </span>
          </div>
        )}
        {!initialRef && invalidRef && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.08] px-3 py-2.5 text-xs text-amber-200">
            <span>Referral code not found. You can still create your account.</span>
          </div>
        )}
        <input type="hidden" name="refCode" value={initialRef ?? ""} />
        <Field label="Full name" name="fullName" type="text" autoComplete="name" placeholder="Your name" />
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
        <PasswordInput
          label="Password"
          name="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          required={true}
          minLength={8}
          className="w-full"
        />
        <PasswordInput
          label="Confirm password"
          name="confirm"
          placeholder="Repeat your password"
          autoComplete="new-password"
          required={true}
          minLength={8}
          className="w-full"
        />
        <button type="submit" disabled={pending} className="btn btn-primary w-full !py-3 disabled:opacity-60">
          {pending ? "Creating account…" : "Create account"}
        </button>
        <p className="text-center text-xs leading-relaxed text-faint">
          By creating an account you agree to use BlackVant for informational purposes only. Market analysis is not financial advice.
        </p>
      </form>
    </AuthShell>
  );
}
