"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BlackVantLogo } from "@/components/brand/BlackVantLogo";
import { cn } from "@/lib/format";

const MARKET_ITEMS = [
  { href: "/markets?market=forex", label: "Forex" },
  { href: "/markets?market=crypto", label: "Crypto" },
  { href: "/markets?market=stocks", label: "Stocks" },
  { href: "/screener", label: "Screener" },
];

const MAIN_LINKS = [
  { href: "/screener", label: "Screener" },
  { href: "/ai", label: "AI Analyst" },
  { href: "/pricing", label: "Pricing" },
  { href: "/community", label: "Community" },
  { href: "/about", label: "About" },
];

const MOBILE_LINKS = [
  { href: "/", label: "Home" },
  { href: "/markets", label: "Markets" },
  { href: "/screener", label: "Screener" },
  { href: "/ai", label: "AI Analyst" },
  { href: "/pricing", label: "Pricing" },
  { href: "/community", label: "Community" },
  { href: "/about", label: "About" },
];

const NAV_LINK =
  "relative inline-flex min-h-[44px] items-center rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-200 xl:px-3";

export function Navbar({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [marketsOpen, setMarketsOpen] = useState(false);
  const marketsRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpen(false);
    setMarketsOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!marketsRef.current?.contains(target)) setMarketsOpen(false);
      if (!headerRef.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMarketsOpen(false);
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    const path = href.split("?")[0];
    return pathname === path || pathname.startsWith(`${path}/`);
  };
  const marketsActive = pathname === "/markets" || pathname.startsWith("/markets/");

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 h-16 w-full border-b border-white/10 bg-[#030405]/95 backdrop-blur sm:h-[72px]"
    >
      <div className="relative mx-auto flex h-full w-full max-w-7xl items-center justify-between gap-3 overflow-hidden px-4 lg:px-6">
        <Link
          href="/"
          aria-label="BlackVant home"
          className="flex min-w-0 max-w-[190px] shrink-0 items-center overflow-hidden sm:max-w-[240px]"
        >
          <BlackVantLogo variant="horizontal" priority />
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          <Link
            href="/"
            aria-current={isActive("/") ? "page" : undefined}
            className={cn(
              NAV_LINK,
              isActive("/") ? "text-white" : "text-muted hover:bg-white/[0.04] hover:text-fg",
            )}
          >
            Home
            {isActive("/") && <span className="absolute inset-x-2.5 -bottom-[13px] h-px bg-mint" />}
          </Link>

          <div className="relative" ref={marketsRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={marketsOpen}
              aria-controls="markets-menu"
              onClick={() => setMarketsOpen((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setMarketsOpen(true);
                }
              }}
              className={cn(
                NAV_LINK,
                "gap-1.5",
                marketsActive ? "text-white" : "text-muted hover:bg-white/[0.04] hover:text-fg",
              )}
            >
              Markets
              <svg
                viewBox="0 0 16 16"
                className={cn("h-3.5 w-3.5 transition-transform duration-200", marketsOpen && "rotate-180")}
                fill="none"
                aria-hidden="true"
              >
                <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {marketsActive && <span className="absolute inset-x-2.5 -bottom-[13px] h-px bg-mint" />}
            </button>
            <div
              id="markets-menu"
              role="menu"
              hidden={!marketsOpen}
              className={cn(
                "absolute left-0 top-[calc(100%+14px)] min-w-[220px] rounded-2xl border border-white/10 bg-[#0d1117]/96 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl",
                !marketsOpen && "hidden",
              )}
            >
                {MARKET_ITEMS.map((item) => (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    role="menuitem"
                    className={cn(
                      "flex min-h-[44px] items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors duration-150",
                      (item.href === "/screener" ? isActive("/screener") : marketsActive)
                        ? "bg-mint/[0.1] text-white"
                        : "text-muted hover:bg-white/[0.05] hover:text-fg",
                    )}
                    onClick={() => setMarketsOpen(false)}
                  >
                    <span>{item.label}</span>
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-faint" fill="none" aria-hidden="true">
                      <path d="M5 3l5 5-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                ))}
            </div>
          </div>

          {MAIN_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={cn(
                NAV_LINK,
                isActive(link.href) ? "text-white" : "text-muted hover:bg-white/[0.04] hover:text-fg",
              )}
            >
              {link.label}
              {isActive(link.href) && <span className="absolute inset-x-2.5 -bottom-[13px] h-px bg-mint" />}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {isAuthenticated ? (
            <Link
              href="/members"
              className="btn btn-ghost hidden min-h-[44px] !border-mint/30 !px-3 !py-2 !text-xs !text-mint hover:!bg-mint/[0.10] lg:inline-flex xl:!px-4 xl:!text-[13px]"
            >
              Members Area
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="btn btn-ghost hidden min-h-[44px] !bg-transparent !px-3 !py-2 !text-xs lg:inline-flex xl:!px-4 xl:!text-[13px]"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="btn btn-ghost hidden min-h-[44px] !border-mint/30 !px-3 !py-2 !text-xs !text-mint hover:!bg-mint/[0.10] lg:inline-flex xl:!px-4 xl:!text-[13px]"
              >
                Register
              </Link>
            </>
          )}
          <Link
            href="/terminal"
            className="btn btn-primary hidden min-h-[44px] !px-3 !py-2 !text-xs lg:inline-flex xl:!px-4 xl:!text-[13px]"
          >
            Open Terminal →
          </Link>

          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
            className="relative z-50 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-line bg-white/[0.02] text-muted transition hover:bg-white/[0.06] hover:text-fg lg:hidden"
          >
            {open ? (
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M4 6h12M4 10h12M4 14h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-nav"
          className="absolute inset-x-0 top-full z-50 max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-white/10 bg-[#030405]/98 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:max-h-[calc(100vh-4.5rem)] lg:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {MOBILE_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(link.href) ? "page" : undefined}
                className={cn(
                  "flex min-h-[44px] items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive(link.href)
                    ? "bg-mint/[0.08] text-mint"
                    : "text-muted hover:bg-white/[0.04] hover:text-fg",
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-1 grid grid-cols-3 gap-1.5 px-1">
              {MARKET_ITEMS.filter((item) => item.href.startsWith("/markets")).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-lg border border-line bg-white/[0.02] px-2 text-xs font-medium text-muted transition hover:border-mint/25 hover:text-mint"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 grid gap-2">
              {isAuthenticated ? (
                <Link
                  href="/members"
                  onClick={() => setOpen(false)}
                  className="btn btn-ghost min-h-[44px] w-full !border-mint/30 !py-2.5 !text-mint"
                >
                  Members Area
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="btn btn-ghost min-h-[44px] w-full !py-2.5"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="btn btn-ghost min-h-[44px] w-full !border-mint/30 !py-2.5 !text-mint"
                  >
                    Register
                  </Link>
                </>
              )}
              <Link
                href="/terminal"
                onClick={() => setOpen(false)}
                className="btn btn-primary min-h-[44px] w-full !py-2.5"
              >
                Open Terminal →
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
