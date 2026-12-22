import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { displayName, getProfile, requireUser } from "@/lib/auth/session";
import { ProfileForm } from "@/components/members/ProfileForm";

export const metadata: Metadata = { title: "Profile & Security" };

export default async function ProfilePage() {
  const user = await requireUser();
  const profile = await getProfile();
  const name = displayName(user, profile);
  const memberSince = new Date(profile?.created_at ?? user.created_at).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Profile & Security" }]} />
      <div>
        <p className="eyebrow">Members Area</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Profile &amp; Security</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Manage your account details and security settings.
        </p>
      </div>

      <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-2">
        <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Profile</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Personal details</h2>
          <p className="mt-2 text-sm text-muted">This name is shown in your Members Area.</p>
          <div className="mt-6 w-full min-w-0">
            <ProfileForm initialName={name === user.email?.split("@")[0] ? "" : name} />
          </div>
        </div>

        <div className="w-full min-w-0 space-y-6">
          <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
            <p className="label">Account</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Account information</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex flex-col gap-1 border-t border-line pt-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <dt className="shrink-0 text-muted">Email</dt>
                <dd className="min-w-0 break-all font-medium text-fg sm:text-right">{user.email}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <dt className="text-muted">Member since</dt>
                <dd className="font-medium text-fg">{memberSince}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <dt className="text-muted">Email verified</dt>
                <dd className={user.email_confirmed_at ? "font-medium text-mint" : "font-medium text-amber"}>
                  {user.email_confirmed_at ? "Verified" : "Pending"}
                </dd>
              </div>
              <div className="flex flex-col gap-1 border-t border-line pt-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <dt className="shrink-0 text-muted">User ID</dt>
                <dd className="min-w-0 break-all font-mono text-xs text-faint sm:text-right">{user.id}</dd>
              </div>
            </dl>
          </div>

          <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
            <p className="label">Security</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-white">Password</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              To change your password, use the secure password reset flow. We’ll send a reset link to your email.
            </p>
            <Link href="/forgot-password" className="btn btn-ghost mt-5 !py-2.5">
              Send password reset link
            </Link>
          </div>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-faint">
        Security note: sessions are validated on the server. Wallet balances (when enabled) are managed server-side only and cannot be modified from the client.
      </p>
    </div>
  );
}
