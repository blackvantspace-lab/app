import type { ComponentType, SVGProps } from "react";

export type NavIconName =
  | "dashboard"
  | "ai"
  | "screener"
  | "signals"
  | "watchlist"
  | "saved"
  | "wallet"
  | "history"
  | "profile"
  | "settings"
  | "affiliate"
  | "terminal";

export type MembersNavItem = {
  href: string;
  label: string;
  icon: NavIconName;
  soon?: boolean;
  adminOnly?: boolean;
};

export const MEMBERS_NAV: MembersNavItem[] = [
  { href: "/members", label: "Overview", icon: "dashboard" },
  { href: "/terminal", label: "Terminal Workspace", icon: "terminal" },
  { href: "/members/ai-analyst", label: "BVsmart Analysis", icon: "ai" },
  { href: "/members/screener", label: "Market Screener", icon: "screener" },
  { href: "/members/watchlist", label: "Watchlist", icon: "watchlist" },
  { href: "/members/saved", label: "Saved Analysis", icon: "saved" },
  { href: "/members/wallet", label: "Wallet & Transfers", icon: "wallet" },
  { href: "/members/transactions", label: "Transaction History", icon: "history" },
  { href: "/members/affiliate", label: "Affiliate", icon: "affiliate" },
  { href: "/members/settings", label: "Settings", icon: "settings" },
  { href: "/members/admin", label: "Admin", icon: "dashboard", adminOnly: true },
];

type IconProps = SVGProps<SVGSVGElement>;
const base = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function I({ children, ...props }: IconProps & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true" {...props}>
      <g {...base}>{children}</g>
    </svg>
  );
}

export const ICONS: Record<NavIconName, ComponentType<IconProps>> = {
  dashboard: (p) => <I {...p}><path d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z" /></I>,
  ai: (p) => <I {...p}><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /><circle cx="12" cy="12" r="4" /></I>,
  screener: (p) => <I {...p}><path d="M4 5h16M7 12h10M10 19h4" /></I>,
  signals: (p) => <I {...p}><path d="M3 12h3l2 7 4-14 2 7h5" /></I>,
  watchlist: (p) => <I {...p}><path d="M6 4h9l3 3v13H6z" /><path d="M15 4v3h3M9 12h6M9 16h4" /></I>,
  saved: (p) => <I {...p}><path d="M19 21 12 17 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></I>,
  wallet: (p) => <I {...p}><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h13v14h-13A2.5 2.5 0 0 1 3 16.5z" /><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H20" /><path d="M16 12h.01" strokeWidth="2.4" /></I>,
  history: (p) => <I {...p}><circle cx="12" cy="12" r="8" /><path d="M12 7v5l3 2" /></I>,
  profile: (p) => <I {...p}><path d="M20 21a8 8 0 0 0-16 0" /><circle cx="12" cy="8" r="4" /></I>,
  settings: (p) => <I {...p}><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 1-2.1-.08l-.15-.09a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.2a2 2 0 0 1-1 1.72l-.15.1a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2.1-.08l.15.08a2 2 0 0 1 1 1.74V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 1 2.1.08l.15.09a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.2a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2.1.08l-.15-.09a2 2 0 0 1-1-1.74V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></I>,
  affiliate: (p) => <I {...p}><circle cx="6" cy="12" r="3" /><circle cx="18" cy="6" r="3" /><circle cx="18" cy="18" r="3" /><path d="M8.6 10.7l6.8-3.4M8.6 13.3l6.8 3.4" /></I>,
  terminal: (p) => <I {...p}><path d="M7 3v3M7 15v3M17 5v2M17 14v4" /><rect x="5" y="6" width="4" height="9" rx="1" /><rect x="15" y="7" width="4" height="7" rx="1" /></I>,
};

export function NavIcon({ name, className }: { name: NavIconName; className?: string }) {
  const C = ICONS[name];
  return <C className={className} />;
}
