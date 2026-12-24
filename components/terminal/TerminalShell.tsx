"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { signOut } from "@/lib/auth/actions";
import { INSTRUMENTS } from "@/lib/instruments";
import type { DataMode } from "@/lib/types";
import { DataModeBadge } from "@/components/DataModeBadge";
import { cn, formatUpdatedTime } from "@/lib/format";

// Only timeframes actually supported by /api/market/history and /api/analyze.
const TIMEFRAMES = ["1H", "4H", "1D"];

function TerminalProfileMenu({
  name,
  email,
  credits,
  isAdmin,
}: {
  name: string;
  email: string;
  credits: number;
  isAdmin: boolean;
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

  const links = [
    { href: "/members", label: "Members Overview" },
    { href: "/members/wallet", label: "Wallet & Transfers" },
    { href: "/members/affiliate", label: "Affiliate" },
    { href: "/members/settings", label: "Settings" },
    ...(isAdmin ? [{ href: "/members/admin", label: "Admin" }] : []),
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="terminal-profile-menu"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-white/[0.03] px-2 py-1.5 text-left transition hover:bg-white/[0.06]"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-mint/15 text-sm font-bold text-mint ring-1 ring-mint/25">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block max-w-[120px] truncate text-xs font-medium text-fg">{name}</span>
          <span className="block text-[10px] text-faint">{credits.toFixed(2)} BVcredit</span>
        </span>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-muted" fill="none" aria-hidden="true">
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div
        id="terminal-profile-menu"
        role="menu"
        hidden={!open}
        className={cn(
          "absolute right-0 top-[calc(100%+8px)] z-50 min-w-[230px] rounded-2xl border border-white/10 bg-[#0d1117]/96 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl",
          !open && "hidden",
        )}
      >
          <div className="px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium text-white">{name}</p>
              {isAdmin && (
                <span className="shrink-0 rounded-full border border-bronze/35 bg-bronze/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-bronze-2">
                  Admin
                </span>
              )}
            </div>
            <p className="truncate text-xs text-muted">{email}</p>
            <p className="mt-1.5 text-[11px] font-medium text-mint">Main Wallet · {credits.toFixed(2)} BVcredit</p>
          </div>
          <div className="my-1 h-px bg-white/[0.06]" />
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm text-muted transition hover:bg-white/[0.05] hover:text-fg"
            >
              {item.label}
            </Link>
          ))}
          <div className="my-1 h-px bg-white/[0.06]" />
          <form action={signOut}>
            <button
              type="submit"
              role="menuitem"
              className="flex min-h-[44px] w-full items-center rounded-xl px-3 py-2 text-sm text-muted transition hover:bg-bear/[0.08] hover:text-[#ff9aaa]"
            >
              Logout
            </button>
          </form>
      </div>
    </div>
  );
}

export function TerminalShell({
  children,
  isAuthenticated,
  name,
  email,
  credits,
  isAdmin,
  initialDataMode,
}: {
  children: React.ReactNode;
  isAuthenticated: boolean;
  name: string;
  email: string;
  credits: number;
  isAdmin: boolean;
  initialDataMode?: DataMode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [symbol, setSymbol] = useState("BTCUSD");
  const [timeframe, setTimeframe] = useState("1D");
  const [dataMode, setDataMode] = useState<DataMode | null>(initialDataMode ?? null);
  const [updatedAt, setUpdatedAt] = useState<number | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/market/quote?symbols=${encodeURIComponent(symbol)}&hydrate=1`)
      .then(async (res) => {
        if (!res.ok) throw new Error("quote request failed");
        return (await res.json()) as {
          quote?: { dataMode?: DataMode; updatedAt?: number };
          quotes?: Array<{ dataMode?: DataMode; updatedAt?: number }>;
          dataMode?: DataMode;
          updatedAt?: number;
        };
      })
      .then((data) => {
        if (cancelled) return;
        const q = data.quote ?? data.quotes?.[0];
        setDataMode(q?.dataMode ?? data.dataMode ?? "demo");
        setUpdatedAt(q?.updatedAt ?? data.updatedAt);
      })
      .catch(() => {
        if (cancelled) return;
        setDataMode("demo");
      });
    return () => {
      cancelled = true;
    };
  }, [symbol]);
  const headerRef = useRef<HTMLElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!headerRef.current?.contains(target) && !drawerRef.current?.contains(target)) {
        setDrawerOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const memberLinks = [
    { href: "/members", label: "Members Dashboard" },
    { href: "/members/wallet", label: "Wallet & Transfers" },
    { href: "/members/affiliate", label: "Affiliate" },
    { href: "/members/settings", label: "Settings" },
    ...(isAdmin ? [{ href: "/members/admin", label: "Admin" }] : []),
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-ink-2 text-fg">
      <header ref={headerRef} className="sticky top-0 z-50 border-b border-line bg-ink">
        <div className="flex w-full max-w-full min-w-0 flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5 lg:flex-nowrap">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open terminal menu"
              aria-expanded={drawerOpen}
              aria-controls="terminal-mobile-nav"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-white/[0.03] text-fg transition hover:bg-white/[0.06] md:hidden"
            >
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </button>
            <Link href="/" aria-label="BlackVant home" className="min-w-0 shrink-0">
              <BlackVantLogo variant="horizontal" />
            </Link>
            {isAuthenticated ? (
              <Link
                href="/members"
                className="btn btn-ghost min-h-[44px] !px-2.5 !py-1.5 text-[11px] sm:!px-3 sm:text-xs"
              >
                ← Members Dashboard
              </Link>
            ) : (
              <Link href="/" className="btn btn-ghost min-h-[44px] !px-2.5 !py-1.5 text-[11px] sm:!px-3 sm:text-xs">
                ← Back to Home
              </Link>
            )}
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]",
                isAuthenticated
                  ? "border-mint/25 bg-mint/10 text-mint"
                  : "border-amber-400/30 bg-amber-400/10 text-amber-200",
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", isAuthenticated ? "bg-mint" : "bg-amber")} />
              {isAuthenticated ? "Member Terminal" : "Public Workspace"}
            </span>
            {dataMode ? (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <DataModeBadge mode={dataMode} compact />
                {updatedAt ? (
                  <span className="hidden text-[10px] font-medium text-faint sm:inline">
                    Updated {formatUpdatedTime(updatedAt)}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="text-[10px] font-medium text-muted">Checking data…</span>
            )}
          </div>

          <div className="order-3 flex w-full max-w-full min-w-0 items-center gap-2 overflow-x-auto pb-0.5 lg:order-none lg:w-auto lg:overflow-visible lg:pb-0">
            <label className="sr-only" htmlFor="terminal-symbol">
              Symbol
            </label>
            <select
              id="terminal-symbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="min-h-[44px] rounded-xl border border-line bg-ink px-3 text-xs font-semibold text-fg outline-none focus:border-mint/50"
            >
              {INSTRUMENTS.map((inst) => (
                <option key={inst.symbol} value={inst.symbol}>
                  {inst.symbol}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="terminal-timeframe">
              Timeframe
            </label>
            <select
              id="terminal-timeframe"
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              className="min-h-[44px] rounded-xl border border-line bg-ink px-3 text-xs font-semibold text-fg outline-none focus:border-mint/50"
            >
              {TIMEFRAMES.map((tf) => (
                <option key={tf} value={tf}>
                  {tf}
                </option>
              ))}
            </select>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAuthenticated ? (
              <>
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-mint/25 bg-mint/10 px-2.5 py-1.5 text-[10px] font-semibold text-mint"
                  aria-label={`Main Wallet: ${credits.toFixed(2)} BVcredit`}
                >
                  <span className="hidden sm:inline">Main Wallet</span>
                  <span>{credits.toFixed(0)} BVcredit</span>
                </span>
                <TerminalProfileMenu name={name} email={email} credits={credits} isAdmin={isAdmin} />
              </>
            ) : (
              <>
                <Link
                  href="/login?next=/terminal"
                  className="btn btn-primary min-h-[44px] !px-3.5 !py-2 text-xs"
                >
                  Sign in
                </Link>
                <Link
                  href="/"
                  className="btn btn-ghost hidden min-h-[44px] !px-3.5 !py-2 text-xs sm:inline-flex"
                >
                  Back to Home
                </Link>
              </>
            )}
          </div>
        </div>

        {!isAuthenticated && (
          <div className="border-t border-amber-400/20 bg-amber-400/[0.06] px-4 py-2 text-center text-xs text-amber-200">
            Public Workspace — Sign in to save layouts, watchlists, and use BVsmart Analysis.
          </div>
        )}
      </header>

      <div className={cn("fixed inset-0 z-[70] md:hidden", !drawerOpen && "hidden")}>
          <button
            type="button"
            aria-label="Close terminal menu"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            ref={drawerRef}
            id="terminal-mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Terminal menu"
            className="absolute inset-y-0 left-0 flex h-[100dvh] w-[min(290px,88vw)] flex-col overflow-hidden border-r border-line bg-[#07090b] pb-[env(safe-area-inset-bottom)] shadow-2xl"
          >
            <div className="flex h-16 items-center justify-between gap-2 border-b border-line px-4">
              <BlackVantLogo variant="horizontal" showSubtitle={false} wordmarkClassName="text-sm" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close terminal menu"
                className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-white/[0.03] text-muted hover:text-fg"
              >
                <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                  <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Terminal mobile navigation">
              <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">
                {isAuthenticated ? "Members Area" : "Public Workspace"}
              </p>
              {isAuthenticated ? (
                memberLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-white/[0.05] hover:text-fg"
                  >
                    {item.label}
                  </Link>
                ))
              ) : (
                <>
                  <Link href="/" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                    Home
                  </Link>
                  <Link href="/markets" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                    Markets
                  </Link>
                  <Link href="/pricing" onClick={() => setDrawerOpen(false)} className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium text-muted hover:bg-white/[0.05] hover:text-fg">
                    Pricing
                  </Link>
                  <Link href="/login?next=/terminal" onClick={() => setDrawerOpen(false)} className="mt-2 flex min-h-[44px] items-center justify-center rounded-xl bg-mint px-3 py-2.5 text-sm font-semibold text-ink">
                    Sign in
                  </Link>
                </>
              )}
            </nav>
            {isAuthenticated && (
              <div className="shrink-0 border-t border-line p-4">
                <form action={signOut}>
                  <button
                    type="submit"
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted transition hover:bg-bear/[0.08] hover:text-[#ff9aaa]"
                  >
                    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <path d="M16 17l5-5-5-5" />
                      <path d="M21 12H9" />
                    </svg>
                    Logout
                  </button>
                </form>
              </div>
            )}
          </aside>
      </div>

      <main id="main-content" className="min-w-0 w-full max-w-full overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}
