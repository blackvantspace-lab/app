"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type AuthState } from "@/lib/auth/actions";
import { AuthShell, Field, FormAlert } from "./AuthShell";
import { PasswordInput } from "@/components/ui/PasswordInput";

export function LoginForm({
  nextPath,
  error,
  refCode = null,
}: {
  nextPath?: string;
  error?: string;
  refCode?: string | null;
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  const banner = state.error || (error === "auth_callback_failed" ? "Sign-in link is invalid or expired. Please try again." : undefined);

  return (
    <AuthShell
      eyebrow="Members area"
      title="Sign in to your terminal"
      subtitle="Access your BlackVant dashboard, signals, and AI analyst workspace."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            href={refCode ? `/register?ref=${encodeURIComponent(refCode)}` : "/register"}
            className="font-medium text-mint hover:underline"
          >
            Create one
          </Link>
        </>
      }
    >
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={nextPath ?? "/members"} />
        <FormAlert error={banner} />
        <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" />
        <PasswordInput
          label="Password"
          name="password"
          placeholder="Your password"
          autoComplete="current-password"
          required={true}
          minLength={6}
          className="w-full"
        />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm text-muted transition-colors hover:text-mint">
            Forgot password?
          </Link>
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary w-full !py-3 disabled:opacity-60">
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </AuthShell>
  );
}
