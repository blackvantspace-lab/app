"use client";

import { useActionState } from "react";
import { updateProfile, type ProfileState } from "@/lib/auth/profile-actions";
import { FormAlert } from "@/components/auth/AuthShell";

export function ProfileForm({ initialName }: { initialName: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});

  return (
    <form action={action} className="space-y-4">
      <FormAlert error={state.error} message={state.message} />
      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">Full name</span>
        <input
          name="fullName"
          type="text"
          defaultValue={initialName}
          autoComplete="name"
          required
          className="w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-sm text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15"
        />
      </label>
      <button type="submit" disabled={pending} className="btn btn-primary !py-2.5 disabled:opacity-60">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
