"use client";

import { useActionState } from "react";
import { cn } from "@/lib/format";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { updatePassword, type PasswordState } from "@/lib/auth/actions";
import { FormAlert } from "@/components/auth/AuthShell";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(updatePassword, {});

  return (
    <form action={action} className="space-y-4">
      <FormAlert error={state.error} message={state.message} />
      <PasswordInput
        label="New password"
        name="newPassword"
        placeholder="At least 8 characters"
        autoComplete="new-password"
        required={true}
        minLength={8}
        className="w-full"
      />
      <PasswordInput
        label="Confirm new password"
        name="confirmPassword"
        placeholder="Repeat your password"
        autoComplete="new-password"
        required={true}
        minLength={8}
        className="w-full"
      />
      <button type="submit" disabled={pending} className="btn btn-primary w-full !py-3 disabled:opacity-60 sm:w-auto">
        {pending ? "Saving…" : "Update password"}
      </button>
    </form>
  );
}