"use client";

import { useId, useState, type ComponentProps } from "react";
import { cn } from "@/lib/format";

type PasswordInputProps = Omit<ComponentProps<"input">, "type"> & {
  /** Optional visible label rendered above the input. */
  label?: string;
};

/**
 * Password input with a show/hide toggle (eye icon).
 * - Starts hidden (type="password").
 * - Toggle button is type="button" so it never submits the form.
 * - Accessible: dynamic aria-label + aria-pressed, keyboard friendly.
 * - Theme: dark fintech emerald; icon neutral, emerald on hover/focus.
 */
export function PasswordInput({
  label,
  name,
  className,
  autoComplete = "current-password",
  required = true,
  minLength = 8,
  placeholder = "At least 8 characters",
  disabled,
  id: idProp,
  ...inputProps
}: PasswordInputProps) {
  const [show, setShow] = useState(false);
  const autoId = useId();
  const inputId = idProp ?? (name ? `${name}-${autoId}` : autoId);

  return (
    <div className="block">
      {label && (
        <label htmlFor={inputId} className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          {...inputProps}
          id={inputId}
          name={name}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={label}
          className={cn(
            "box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 pr-12 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 disabled:opacity-60 sm:text-sm",
            className,
          )}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          aria-controls={inputId}
          disabled={disabled}
          className="absolute right-1 top-1/2 flex h-11 w-11 min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg p-0 text-faint transition-colors duration-150 hover:text-mint focus:outline-none focus-visible:ring-2 focus-visible:ring-mint/40 disabled:opacity-50"
        >
          {show ? (
            // Eye-off icon (password visible -> click to hide)
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            // Eye icon (password hidden -> click to show)
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
