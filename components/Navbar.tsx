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

const LINKS = [
  { href: "/screener", label: "Screener" },
  { href: "/ai", label: "AI Analyst" },
  { href: "/pricing", label: "Pricing" },
  { href: "/community", label: "Community" },
];

const MOBILE_LINKS = [
  { href: "/markets?market=forex", label: "Forex" },
  { href: "/markets?market=crypto", label: "Crypto" },
  { href: "/markets?market=stocks", label: "Stocks" },
  { href: "/screener", label: "Screener" },
  { href: "/ai", label: "AI Analyst" },
  { href: "/pricing", label: "Pricing" },
  { href: "/community", label: "Community" },
];

export function Navbar({ isAuthenticated = false }: { isAuthenticated?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [marketsOpen, setMarketsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const marketsRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpen(false);
    setMarketsOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const marketsActive = pathname.startsWith("/markets");

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-50 border-b transition-all duration-300",
        scrolled
          ? "border-white/[0.1] bg-ink/82 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl"
          : "border-line bg-ink/72 backdrop-blur-md",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="BlackVant home" className="shrink-0">
          <BlackVantLogo variant="horizontal" size={168} className="h-auto w-[142px] sm:w-[168px]" />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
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
                "relative inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200",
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
              {marketsActive && <span className="absolute inset-x-3 -bottom-[13px] h-px bg-mint" />}
            </button>
            {marketsOpen && (
              <div
                id="markets-menu"
                role="menu"
                className="absolute left-0 top-[calc(100%+14px)] min-w-[220px] rounded-2xl border border-white/10 bg-[#0b1119]/96 p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl"
              >
                {MARKET_ITEMS.map((item) => (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    role="menuitem"
                    className={cn(
                      "flex min-h-[44px] items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors duration-150",
                      isActive(item.href.split("?")[0])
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
            )}
          </div>

          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "relative inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200",
                isActive(link.href) ? "text-white" : "text-muted hover:bg-white/[0.04] hover:text-fg",
              )}
            >
              {link.label}
              {isActive(link.href) && <span className="absolute inset-x-3 -bottom-[13px] h-px bg-mint" />}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href={isAuthenticated ? "/members" : "/login?next=/members"}
            className="btn btn-ghost hidden min-h-[44px] !px-4 !py-2 !text-[13px] sm:inline-flex"
          >
            {isAuthenticated ? "Members Area" : "Sign in"}
          </Link>
          <Link
            href="/terminal"
            className="btn btn-primary hidden min-h-[44px] !px-4 !py-2 !text-[13px] sm:inline-flex"
          >
            Open Terminal →
          </Link>

          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-white/[0.02] text-muted transition hover:bg-white/[0.06] hover:text-fg md:hidden"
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
          className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-line bg-ink/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl md:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">Explore</p>
            {MOBILE_LINKS.map((link) => (
              <Link
                key={link.href + link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex min-h-[44px] items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive(link.href.split("?")[0])
                    ? "bg-mint/[0.08] text-mint"
                    : "text-muted hover:bg-white/[0.04] hover:text-fg",
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-3 grid gap-2">
              <Link
                href={isAuthenticated ? "/members" : "/login?next=/members"}
                onClick={() => setOpen(false)}
                className="btn btn-ghost min-h-[44px] w-full !py-2.5"
              >
                {isAuthenticated ? "Members Area" : "Sign in"}
              </Link>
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
