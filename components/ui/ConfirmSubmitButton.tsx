"use client";

import { useEffect, useState, type ReactNode } from "react";

export function ConfirmSubmitButton({
  children,
  className,
  title,
  description,
  confirmLabel = "Confirm",
  disabled = false,
  name,
  value,
}: {
  children: ReactNode;
  className?: string;
  title: string;
  description: string;
  confirmLabel?: string;
  disabled?: boolean;
  name?: string;
  value?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={className}
      >
        {children}
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-description"
        >
          <button
            type="button"
            aria-label="Close confirmation dialog"
            className="absolute inset-0"
            onClick={() => setOpen(false)}
          />
          <div className="relative max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-line bg-[#0d1117] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:p-5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close confirmation dialog"
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white/[0.03] text-muted transition hover:bg-white/[0.06] hover:text-fg"
            >
              <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
            <h2 id="confirm-dialog-title" className="pr-12 font-display text-lg font-semibold text-white">
              {title}
            </h2>
            <p id="confirm-dialog-description" className="mt-2 text-sm leading-relaxed text-muted">
              {description}
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn btn-ghost min-h-[44px] !px-4 !py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                name={name}
                value={value}
                onClick={() => setOpen(false)}
                className="btn btn-primary min-h-[44px] !px-4 !py-2 text-xs"
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
