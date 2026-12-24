"use client";

import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/format";
import { INSTRUMENTS } from "@/lib/instruments";
import type { Instrument, Market } from "@/lib/types";

const MARKET_TAG: Record<Market, string> = {
  forex: "FX",
  crypto: "CRYPTO",
  stocks: "STOCKS",
};

const MARKET_TAG_CLASS: Record<Market, string> = {
  forex: "text-blue-400 border-blue-400/30 bg-blue-400/10",
  crypto: "text-mint border-mint/30 bg-mint/10",
  stocks: "text-violet border-violet/30 bg-violet/10",
};

interface InstrumentComboboxProps {
  /** Hidden input name that carries the selected canonical symbol. */
  name?: string;
  defaultValue?: string;
  placeholder?: string;
  id?: string;
  /** Extra classes for the visible text input (theme per surface). */
  inputClassName?: string;
  /** Extra classes for the dropdown panel. */
  panelClassName?: string;
  autoFocus?: boolean;
  onSelect?: (symbol: string) => void;
}

/**
 * Searchable instrument picker over the official catalog (lib/instruments).
 * The form submits the canonical symbol via a hidden input; free text that
 * was never picked from the list submits an empty value (server validates).
 */
export function InstrumentCombobox({
  name = "symbol",
  defaultValue = "",
  placeholder = "Search 51 instruments — e.g. BTCUSD, gold, Apple…",
  id,
  inputClassName,
  panelClassName,
  autoFocus = false,
  onSelect,
}: InstrumentComboboxProps) {
  const known = INSTRUMENTS.some((i) => i.symbol === defaultValue.toUpperCase());
  const [selected, setSelected] = useState<string>(known ? defaultValue.toUpperCase() : "");
  const [query, setQuery] = useState<string>(known ? defaultValue : "");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputId = id ?? `instrument-combobox-${name}`;

  const matches = useMemo<Instrument[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INSTRUMENTS.slice(0, 12);
    return INSTRUMENTS.filter((inst) => {
      if (inst.symbol.toLowerCase().includes(q)) return true;
      if (inst.name.toLowerCase().includes(q)) return true;
      return inst.aliases.some((alias) => alias.toLowerCase().includes(q));
    }).slice(0, 12);
  }, [query]);

  function choose(inst: Instrument) {
    setSelected(inst.symbol);
    setQuery(inst.symbol);
    setOpen(false);
    setHighlight(0);
    onSelect?.(inst.symbol);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (matches.length ? (h + 1) % matches.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (matches.length ? (h - 1 + matches.length) % matches.length : 0));
    } else if (e.key === "Enter") {
      if (matches[highlight]) {
        e.preventDefault();
        choose(matches[highlight]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative w-full min-w-0">
      <input
        type="hidden"
        name={name}
        value={selected}
      />
      <input
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${inputId}-listbox`}
        aria-autocomplete="list"
        autoComplete="off"
        autoFocus={autoFocus}
        value={query}
        placeholder={placeholder}
        onChange={(e) => {
          setQuery(e.target.value);
          setSelected("");
          setOpen(true);
          setHighlight(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          // Close after a tick so option mousedown can fire first.
          window.setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={onKeyDown}
        className={cn(
          "box-border block w-full min-w-0 max-w-full rounded-xl border border-line-strong bg-white/[0.03] px-4 py-3 text-base text-fg placeholder:text-faint outline-none transition focus:border-mint/50 focus:ring-2 focus:ring-mint/15 sm:text-sm",
          inputClassName,
        )}
      />
      {selected && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[10px] font-semibold uppercase tracking-wide text-mint">
          Selected
        </span>
      )}
      {open && (
        <div
          id={`${inputId}-listbox`}
          role="listbox"
          className={cn(
            "absolute z-50 mt-1 max-h-64 w-full min-w-0 overflow-y-auto rounded-xl border border-line-strong bg-[#0d1117] p-1 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]",
            panelClassName,
          )}
        >
          {matches.length === 0 && (
            <p className="px-3 py-2.5 text-xs text-faint">No instrument matches “{query}”.</p>
          )}
          {matches.map((inst, idx) => (
            <button
              key={inst.symbol}
              type="button"
              role="option"
              aria-selected={inst.symbol === selected}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(inst);
              }}
              onMouseEnter={() => setHighlight(idx)}
              className={cn(
                "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors",
                idx === highlight ? "bg-mint/[0.08]" : "hover:bg-white/[0.04]",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 font-display text-xs font-bold text-fg">{inst.symbol}</span>
                <span className="min-w-0 truncate text-xs text-muted">{inst.name}</span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider",
                  MARKET_TAG_CLASS[inst.market],
                )}
              >
                {MARKET_TAG[inst.market]}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}