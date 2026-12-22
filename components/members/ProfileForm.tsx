"use client";

import { useActionState } from "react";
import { updateProfile, type ProfileState } from "@/lib/auth/profile-actions";
import { FormAlert } from "@/components/auth/AuthShell";

export function ProfileForm({ initialName }: { initialName: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});

  return (
    <form action={action} className="space-y-4">
      <FormAlert error={state.error} message={state.message} />
      <label className="block w-full min-w-0">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Full name</span>
        <input
          name="fullName"
          type="text"
          defaultValue={initialName}
          autoComplete="name"
          required
          className="box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm"
        />
      </label>
      <button type="submit" disabled={pending} className="btn btn-primary w-full !py-2.5 disabled:opacity-60 sm:w-auto">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
