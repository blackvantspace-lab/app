"use client";

import { useEffect, useRef, useState } from "react";

export function CopyEmailButton({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(email);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = email;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${email}`}
        className="shrink-0 rounded-full border border-line bg-white/[0.03] px-1.5 py-0.5 text-[9px] font-semibold text-muted transition hover:border-mint/30 hover:text-mint focus-visible:border-mint/40 focus-visible:text-mint"
      >
        {copied ? "Copied!" : "Copy"}
      </button>
      {copied && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[100] rounded-xl border border-mint/30 bg-[#0d1117] px-4 py-2 text-xs font-semibold text-mint shadow-2xl"
        >
          Copied!
        </div>
      )}
    </>
  );
}
