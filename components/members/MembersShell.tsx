"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { MEMBERS_NAV, NavIcon } from "./MembersNav";
import { cn } from "@/lib/format";
import { signOut } from "@/lib/auth/actions";

const PAGE_TITLES: Array<{ prefix: string; label: string }> = [
  { prefix: "/members/ai-analyst", label: "BVsmart Analysis" },
  { prefix: "/members/analisis", label: "BVsmart Analysis" },
  { prefix: "/members/plugin", label: "BVsmart Plug-in" },
  { prefix: "/members/trading", label: "BVsmart Trading" },
  { prefix: "/members/screener", label: "Market Screener" },
  { prefix: "/members/watchlist", label: "Watchlist" },
  { prefix: "/members/saved", label: "Saved Analysis" },
  { prefix: "/members/wallet", label: "Wallet & Transfers" },
  { prefix: "/members/transactions", label: "Transaction History" },
  { prefix: "/members/affiliate", label: "Affiliate" },
  { prefix: "/members/profile", label: "Profile & Security" },
  { prefix: "/members/settings", label: "Settings" },
  { prefix: "/members/signals", label: "Signals" },
  { prefix: "/members/admin", label: "Admin" },
  { prefix: "/members", label: "Overview" },
];

function memberPageTitle(pathname: string): string {
  return PAGE_TITLES.find((item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`))?.label ?? "Members Area";
}

function ProfileMenu({
  name,
  email,
  isAdmin = false,
  align = "right",
}: {
  name: string;
  email: string;
  isAdmin?: boolean;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="member-profile-menu"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-white/[0.03] px-2 py-1.5 text-left transition-colors duration-200 hover:bg-white/[0.06]"
      >
        <div className="grid h-8 w-8 place-items-center rounded-full bg-mint/15 text-sm font-bold text-mint ring-1 ring-mint/25">
          {name.slice(0, 1).toUpperCase()}
        </div>
        <div className="hidden min-w-0 sm:block">
          <p className="max-w-[140px] truncate text-xs font-medium text-fg">{name}</p>
          <p className={cn("text-[10px]", isAdmin ? "font-medium text-bronze-2" : "text-faint")}>{isAdmin ? "Admin" : "Member"}</p>
        </div>
        <svg
          viewBox="0 0 16 16"
          className={cn("h-3.5 w-3.5 text-muted transition-transform duration-200", open && "rotate-180")}
          fill="none"
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div
        id="member-profile-menu"
        role="menu"
        hidden={!open}
        className={cn(
          "absolute top-[calc(100%+10px)] z-50 min-w-[240px] rounded-2xl border border-white/10 bg-[#0d1117]/96 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl",
          align === "right" ? "right-0" : "left-0",
          !open && "hidden",
        )}
      >
          <div className="px-3 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium text-white">{name}</p>
              {isAdmin && (
                <span className="shrink-0 rounded-full border border-bronze/35 bg-bronze/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-bronze-2">
                  Admin
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted">{email}</p>
          </div>
          <div className="my-1 h-px bg-white/[0.06]" />
          {[
            { href: "/members", label: "Members Overview" },
            { href: "/members/wallet", label: "Wallet & Transfers" },
            { href: "/members/affiliate", label: "Affiliate" },
            { href: "/members/settings", label: "Settings" },
            ...(isAdmin ? [{ href: "/members/admin", label: "Admin" }] : []),
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm text-muted transition-colors duration-150 hover:bg-white/[0.05] hover:text-fg"
            >
              {item.label}
            </Link>
          ))}
          <div className="my-1 h-px bg-white/[0.06]" />
          <form action={signOut}>
            <button
              type="submit"
              role="menuitem"
              className="flex min-h-[44px] w-full items-center rounded-xl px-3 py-2.5 text-sm text-muted transition-colors duration-150 hover:bg-bear/[0.08] hover:text-[#ff9aaa]"
            >
              Logout
            </button>
          </form>
      </div>
    </div>
  );
}

export function MembersShell({
  name,
  email,
  credits = 0,
  analysisCredits = 0,
  children,
  isAdmin = false,
}: {
  name: string;
  email: string;
  /** Main Wallet balance (BVcredit). */
  credits?: number;
  /** BVsmart Analysis Wallet balance (BVcredit) — pays for PAYG features. */
  analysisCredits?: number;
  children: React.ReactNode;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const isActive = (href: string) =>
    href === "/members" ? pathname === "/members" : pathname === href || pathname.startsWith(`${href}/`);

  const nav = (
    <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-3" aria-label="Members navigation">
      {MEMBERS_NAV.filter((item) => !item.adminOnly || isAdmin).map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className={cn(
              "group flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
              active
                ? "bg-mint/[0.12] text-white ring-1 ring-inset ring-mint/25"
                : "text-muted hover:bg-white/[0.05] hover:text-fg",
            )}
          >
            <span className={cn("shrink-0 transition-colors", active ? "text-mint" : "text-faint group-hover:text-muted")}>
              <NavIcon name={item.icon} />
            </span>
            <span className="flex-1">{item.label}</span>
            {item.soon && (
              <span className="rounded-full border border-line bg-white/[0.03] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-faint">
                SOON
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const brandHeaderLeft = (
    <>
      <Link href="/" aria-label="BlackVant home" className="flex min-w-0 items-center overflow-hidden">
        <BlackVantLogo variant="horizontal" compact showSubtitle={false} />
      </Link>
      <span className="hidden shrink-0 items-center whitespace-nowrap rounded-full border border-mint/25 bg-mint/10 px-1.5 py-0.5 text-[9px] font-semibold leading-none tracking-[0.1em] text-mint min-[420px]:inline-flex">
        MEMBERS AREA
      </span>
    </>
  );

  const sidebarFooter = (
    <div className="flex shrink-0 flex-col gap-2 border-t border-white/10 bg-[#050807] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-mint/15 font-display text-sm font-bold text-mint ring-1 ring-mint/25">
          {name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-fg">{name}</p>
          <p className="truncate text-xs text-faint">{email}</p>
        </div>
      </div>
      <form action={signOut} className="w-full">
        <button
          type="submit"
          className="flex h-11 min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-red-500/30 px-3 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10 hover:text-red-200"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="M16 17l5-5-5-5" />
            <path d="M21 12H9" />
          </svg>
          Logout
        </button>
      </form>
    </div>
  );

  const sidebarHeader = (
    <div className="flex h-16 shrink-0 items-center justify-between gap-2 overflow-hidden border-b border-white/10 px-3">
      {brandHeaderLeft}
    </div>
  );

  const drawerHeader = (
    <div className="flex h-16 shrink-0 items-center justify-between gap-2 overflow-hidden border-b border-white/10 px-3">
      <div className="flex min-w-0 items-center gap-2 overflow-hidden">{brandHeaderLeft}</div>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Close members menu"
        className="ml-auto flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition hover:text-white"
      >
        <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
          <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#07090b] text-fg">
      <aside className="sticky top-0 hidden h-[100dvh] w-[270px] shrink-0 flex-col border-r border-white/10 bg-[#030405] lg:flex">
        {sidebarHeader}
        {nav}
        {sidebarFooter}
      </aside>

      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Close members menu"
            className="absolute inset-0 z-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <aside
            id="members-mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Members menu"
            className="absolute inset-y-0 left-0 z-10 flex h-[100dvh] w-[82vw] max-w-[320px] flex-col overflow-hidden border-r border-white/10 bg-[#030405] shadow-2xl"
          >
            {drawerHeader}
            {nav}
            {sidebarFooter}
          </aside>
        </div>
      )}

      <div className="flex h-[100dvh] min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#030405] px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-white/[0.03] text-fg transition-colors hover:bg-white/[0.06] lg:hidden"
              aria-label="Open members menu"
              aria-expanded={open}
              aria-controls="members-mobile-nav"
            >
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold text-white">
                {memberPageTitle(pathname)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span
              className="inline-flex max-w-[30vw] items-center gap-1 truncate whitespace-nowrap rounded-full border border-mint/25 bg-mint/10 px-2.5 py-1.5 text-[10px] font-semibold text-mint sm:max-w-none"
              aria-label={`Main Wallet: ${credits.toLocaleString("en-US", { maximumFractionDigits: 2 })} BVcredit`}
              title="Main Wallet balance (BVcredit) — top-ups, referral rewards, transfers"
            >
              <span className="hidden sm:inline">Main · </span>
              <span>{credits.toLocaleString("en-US", { maximumFractionDigits: 0 })} BVC</span>
            </span>
            <span
              className="inline-flex max-w-[30vw] items-center gap-1 truncate whitespace-nowrap rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1.5 text-[10px] font-semibold text-amber-200 sm:max-w-none"
              aria-label={`BVsmart Analysis Wallet: ${analysisCredits.toLocaleString("en-US", { maximumFractionDigits: 2 })} BVcredit`}
              title="BVsmart Analysis Wallet balance (BVcredit) — AI Analyst, screener export, saved analysis, terminal unlocks"
            >
              <span className="hidden sm:inline">Analysis · </span>
              <span>{analysisCredits.toLocaleString("en-US", { maximumFractionDigits: 0 })} BVC</span>
            </span>
            <ProfileMenu name={name} email={email} isAdmin={isAdmin} />
          </div>
        </header>

        <div id="main-content" tabIndex={-1} className="w-full max-w-full min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-6 lg:px-6">
          <div className="mx-auto w-full max-w-7xl min-w-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
