"use client";

import { useState } from "react";

export function AffiliateShare({ link, code }: { link: string; code: string }) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const copy = async (value: string, which: "link" | "code") => {
    try {
      await navigator.clipboard.writeText(value);
      if (which === "link") {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      } else {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      }
    } catch {
      // Clipboard unavailable; ignore.
    }
  };

  const text = encodeURIComponent(
    `Join BlackVant — AI market intelligence for forex, crypto & stocks. Sign up with referral code ${code}:`,
  );
  const encodedLink = encodeURIComponent(link);

  return (
    <div className="space-y-3">
      <div className="flex w-full min-w-0 max-w-full flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line-strong bg-ink/50 px-3 py-2.5">
          <span className="truncate font-mono text-xs text-fg">{link}</span>
        </div>
        <div className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto sm:shrink-0">
          <button
            type="button"
            onClick={() => copy(link, "link")}
            className="btn btn-primary min-w-0 flex-1 !px-4 !py-2.5 text-xs sm:flex-none"
          >
            {copiedLink ? "Copied!" : "Copy Link"}
          </button>
          <button
            type="button"
            onClick={() => copy(code, "code")}
            className="btn btn-ghost min-w-0 flex-1 !px-4 !py-2.5 text-xs sm:flex-none"
          >
            {copiedCode ? "Copied!" : "Copy Code"}
          </button>
        </div>
      </div>
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Share</p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`https://wa.me/?text=${text}%20${encodedLink}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-mint/25 bg-mint/[0.08] px-3 py-2 text-xs font-medium text-mint transition hover:bg-mint/[0.14]"
          >
            WhatsApp
          </a>
          <a
            href={`https://t.me/share/url?url=${encodedLink}&text=${text}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-xs font-medium text-fg transition hover:border-mint/35 hover:text-mint"
          >
            Telegram
          </a>
          <a
            href={`https://twitter.com/intent/tweet?text=${text}&url=${encodedLink}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-xs font-medium text-fg transition hover:border-mint/35 hover:text-mint"
          >
            X / Twitter
          </a>
        </div>
      </div>
    </div>
  );
}
