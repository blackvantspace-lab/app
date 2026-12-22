import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { requireUser } from "@/lib/auth/session";
import { ChangePasswordForm } from "@/components/members/ChangePasswordForm";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <div className="w-full max-w-full min-w-0 space-y-6">
      <Breadcrumbs items={[{ name: "Overview", href: "/members" }, { name: "Settings" }]} />
      <div>
        <p className="eyebrow">Members Area</p>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Settings</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Manage your account preferences. More settings will be added as features roll out.
        </p>
      </div>

      <div className="grid w-full max-w-full min-w-0 gap-6 lg:grid-cols-2">
        <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Account</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Profile & security</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Update your name, review account details, and manage password reset from the Profile & Security page.
          </p>
          <Link href="/members/profile" className="btn btn-ghost mt-5 !py-2.5">Open profile & security</Link>
        </div>

        <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Security</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Password</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Change your password. The new password must be at least 8 characters.
          </p>
          <ChangePasswordForm />
        </div>

        <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Notifications</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Email notifications</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Account emails (confirmation and password reset) are handled through Supabase Auth. Product notifications (signals, low balance) will be configurable here in a future phase.
          </p>
          <div className="mt-5 rounded-xl border border-line bg-white/[0.02] p-4 text-sm text-muted">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <span className="shrink-0">Account email</span>
              <span className="break-all font-medium text-fg">{user.email}</span>
            </div>
          </div>
        </div>

        <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Billing</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Wallet & payments</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            BlackVant uses a PAYG BVcredit wallet. Payments are not enabled yet. When enabled, billing controls will appear here.
          </p>
          <Link href="/members/wallet" className="btn btn-ghost mt-5 !py-2.5">Open wallet & billing</Link>
        </div>

        <div className="card w-full max-w-full min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
          <p className="label">Workspace</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Terminal preferences</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Theme, default market view, and signal preferences will be added here. The terminal currently uses the BlackVant dark theme by default.
          </p>
          <p className="mt-5 inline-flex rounded-full border border-line bg-white/[0.03] px-3 py-1 text-xs text-faint">More settings coming soon</p>
        </div>
      </div>

      <div className="card flex w-full max-w-full min-w-0 flex-col gap-3 overflow-hidden p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="label">Support</p>
          <a
            href="mailto:support@blackvant.space"
            className="mt-2 inline-block text-sm font-semibold text-mint transition-colors hover:underline focus-visible:underline"
          >
            Need help? Contact Support
          </a>
          <p className="mt-1 text-xs text-muted">
            Email us at{" "}
            <a href="mailto:support@blackvant.space" className="text-fg transition-colors hover:text-mint focus-visible:text-mint">
              support@blackvant.space
            </a>
          </p>
        </div>
        <p className="rounded-full border border-line bg-white/[0.02] px-3 py-1 text-xs text-faint">
          Replies within 1–2 business days
        </p>
      </div>
    </div>
  );
}
