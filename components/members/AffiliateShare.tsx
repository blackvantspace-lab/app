"use client";

import { useState } from "react";

export function AffiliateShare({ link, code }: { link: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const text = encodeURIComponent(
    `Sertai BlackVant — AI market intelligence untuk forex, crypto & saham. Daftar dengan kod referral ${code}:`,
  );
  const encodedLink = encodeURIComponent(link);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line-strong bg-ink/50 px-3 py-2.5">
          <span className="truncate font-mono text-xs text-fg">{link}</span>
        </div>
        <button type="button" onClick={copy} className="btn btn-primary shrink-0 !px-4 !py-2.5 text-xs">
          {copied ? "Disalin ✓" : "Copy link"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${text}%20${encodedLink}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-mint/25 bg-mint/[0.08] px-3 py-2 text-xs font-medium text-mint transition hover:bg-mint/[0.14]"
        >
          WhatsApp
        </a>
        <a
          href={`https://t.me/share/url?url=${encodedLink}&text=${text}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-xs font-medium text-fg transition hover:border-mint/35 hover:text-mint"
        >
          Telegram
        </a>
        <a
          href={`https://twitter.com/intent/tweet?text=${text}&url=${encodedLink}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-white/[0.03] px-3 py-2 text-xs font-medium text-fg transition hover:border-mint/35 hover:text-mint"
        >
          X / Twitter
        </a>
      </div>
    </div>
  );
}
