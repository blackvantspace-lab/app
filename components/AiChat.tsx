"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";
import { IconArrow, IconSparkles } from "./Icons";

interface InsufficientInfo {
  cost: number;
  balance: number;
  cta: { label: string; href: string };
}

interface Message {
  id: number;
  role: "user" | "assistant";
  content: string;
  engine?: "llm" | "rules";
  error?: boolean;
  notice?: string;
  insufficient?: InsufficientInfo;
}

const SUGGESTIONS = [
  "What's the setup on BTCUSD right now?",
  "Compare EURUSD and GBPUSD",
  "Strongest signals in crypto right now",
  "Is NVDA a buy or a sell?",
  "What's moving in stocks today?",
  "Analyse gold (XAUUSD)",
];

const GREETING =
  "Hi — I'm BVsmart AI, BlackVant's markets analyst.\n\nAsk me about any instrument in the universe (forex, crypto or stocks) and I'll answer using the engine's latest output: signal, score, confidence, the factors behind it and key levels.\n\nTry one of the suggestions below, or ask in your own words.";

function renderInline(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={`${keyPrefix}-${i}`} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-${i}`}>{part}</span>;
  });
}

function AnswerText({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className="space-y-3">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l, i, arr) => !(l.trim() === "" && i === arr.length - 1));
        const trimmedBlock = block.trim();
        if (!trimmedBlock) return null;
        if (/^[—\-_]{3,}$/.test(trimmedBlock)) {
          return <hr key={bi} className="border-white/10" />;
        }
        return (
          <div key={bi} className="space-y-1.5">
            {lines.map((raw, li) => {
              const line = raw.trim();
              if (!line) return null;
              if (/^[—\-_]{3,}$/.test(line)) return <div key={li} className="my-2 h-px bg-white/10" />;

              if (line.startsWith("•") || /^[-*]\s/.test(line)) {
                const body = line.replace(/^[•\-*]\s*/, "");
                return (
                  <p key={li} className="flex gap-2.5 text-sm leading-relaxed text-fg">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-mint" />
                    <span>{renderInline(body, `${bi}-${li}`)}</span>
                  </p>
                );
              }

              const withoutHash = line.replace(/^#+\s*/, "");
              const isHeading =
                /^#+\s/.test(line) ||
                (lines.length === 1 && withoutHash.endsWith(":") && withoutHash.length < 70) ||
                (withoutHash === withoutHash.toUpperCase() && /[A-Z]/.test(withoutHash) && withoutHash.length < 60) ||
                (li === 0 && lines.length > 1 && withoutHash.length < 120);

              if (isHeading) {
                return (
                  <p key={li} className="pt-1 text-sm leading-relaxed font-semibold text-white">
                    {renderInline(withoutHash, `${bi}-${li}`)}
                  </p>
                );
              }

              return (
                <p key={li} className="text-sm leading-relaxed text-fg">
                  {renderInline(withoutHash, `${bi}-${li}`)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function AiChat({
  needsCredits = false,
  balance,
}: {
  needsCredits?: boolean;
  /** BVsmart Analysis Wallet balance — synced with the server after every debit/refund. */
  balance?: number;
}) {
  const [messages, setMessages] = useState<Message[]>([{ id: 0, role: "assistant", content: GREETING }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [configNotice, setConfigNotice] = useState<string | null>(null);
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  // Surface the deployment status up-front (e.g. "AI not configured — Rules Engine Preview").
  useEffect(() => {
    fetch("/api/ai", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ configured?: boolean }>) : Promise.resolve(null)))
      .then((d) => {
        if (d?.configured === false) setConfigNotice("AI not configured — Rules Engine Preview");
      })
      .catch(() => {});
  }, []);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { id: nextId.current++, role: "user", content: trimmed }]);
    setLoading(true);
    // Stable per-message id: makes server-side debit/refund idempotent if the
    // user's request is retried (network blip, response lost).
    const requestId = crypto.randomUUID();
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: trimmed, requestId }),
      });
      const data = (await res.json()) as {
        reply?: string;
        engine?: "llm" | "rules";
        error?: string;
        code?: string;
        message?: string;
        notice?: string;
        cost?: number;
        balance?: number;
        cta?: InsufficientInfo["cta"];
      };
      if (res.status === 402 && data.code === "INSUFFICIENT_CREDITS") {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: "assistant",
            content: data.message || data.error || "Not enough BVcredit for this message.",
            insufficient: {
              cost: data.cost ?? 5,
              balance: data.balance ?? 0,
              cta: data.cta ?? { label: "Transfer from Main Wallet", href: "/members/wallet" },
            },
          },
        ]);
        return;
      }
      if (!res.ok) {
        // 502 AI_UNAVAILABLE[_REFUNDED]: the server already refunded the charge
        // (idempotent `refund:<requestId>`). Surface the professional server
        // message, sync the wallet balance and refresh the member page so the
        // topbar Analysis Wallet reflects the refund immediately.
        setMessages((prev) => [
          ...prev,
          {
            id: nextId.current++,
            role: "assistant",
            content: data.error || data.message || "BVsmart AI is temporarily unavailable. Please try again in a moment.",
            error: true,
          },
        ]);
        router.refresh();
        return;
      }
      if (!data.reply) throw new Error(`Request failed (${res.status})`);
      setMessages((prev) => [
        ...prev,
        {
          id: nextId.current++,
          role: "assistant",
          content: data.reply as string,
          engine: data.engine ?? "rules",
          notice: data.notice,
        },
      ]);
      router.refresh();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId.current++,
          role: "assistant",
          content: "I couldn't reach the analysis engine just now. Please try again in a moment.",
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="card overflow-hidden !rounded-2xl">
      {/* header */}
      <div className="flex items-center gap-3 border-b border-line bg-white/[0.02] px-4 py-3.5 sm:px-5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#34d399] to-[#10b981] text-ink">
          <IconSparkles className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">BVsmart AI</p>
          <p className="truncate text-[11px] text-faint">Grounded in the 7-factor engine · 1D timeframe</p>
        </div>
        <span
          className={cn(
            "ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]",
            needsCredits
              ? "border-amber/[0.30] bg-amber/[0.10] text-amber"
              : "border-line bg-white/[0.03] text-muted",
          )}
          title={
            needsCredits
              ? "BVsmart Analysis Wallet below 5 BVcredit — transfer to keep chatting"
              : "BVsmart AI Analyst ready — 5 BVcredit per message"
          }
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", needsCredits ? "bg-amber" : "bg-mint animate-pulse-dot")} />
          {needsCredits ? "Needs BVcredit" : "AI Ready"}
        </span>
      </div>

      {configNotice && (
        <div className="flex items-center justify-center gap-2 border-b border-line bg-white/[0.03] px-4 py-2 text-[11px] text-fg/90">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber" aria-hidden="true" />
          {configNotice}
        </div>
      )}

      {/* messages */}
      <div ref={listRef} className="no-scrollbar max-h-[560px] min-h-[340px] space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="animate-fade-in ml-auto w-fit max-w-[88%] break-words rounded-2xl rounded-bl-md bg-ink-2 border border-line px-4 py-2.5 text-sm font-medium text-white [overflow-wrap:anywhere]">
              {m.content}
            </div>
          ) : (
            <div
              key={m.id}
              className={cn(
                "animate-fade-in max-w-[95%] break-words rounded-2xl rounded-br-md border px-4 py-3.5 [overflow-wrap:anywhere] sm:max-w-[90%]",
                m.error ? "border-bear/30 bg-bear/[0.07]" : "border-line bg-panel",
              )}
            >
              <div className="mb-2 flex items-center gap-2">
                <IconSparkles className="h-3.5 w-3.5 text-mint" />
                <span className="text-[11px] font-semibold tracking-[0.14em] text-fg/90 uppercase">BVsmart AI</span>
                {m.engine && (
                  <span className="rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">
                    {m.engine === "llm" ? "AI + engine data" : "Rules engine"}
                  </span>
                )}
              </div>
              {m.insufficient ? (
                <div className="space-y-3">
                  <p className="text-sm leading-relaxed text-fg">{m.content}</p>
                  <p className="text-xs text-muted">
                    Message cost <span className="font-semibold text-fg">{m.insufficient.cost} BVcredit</span> · Wallet
                    balance <span className="font-semibold text-fg">{m.insufficient.balance} BVcredit</span>
                  </p>
                  <Link
                    href={m.insufficient.cta.href}
                    className="btn btn-primary inline-flex w-fit items-center gap-2 !h-9 !px-4 !py-0 text-xs font-semibold"
                  >
                    {m.insufficient.cta.label}
                    <IconArrow className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <AnswerText text={m.content} />
              )}
              {m.notice && !m.insufficient && (
                <p className="mt-2 border-t border-line pt-2 text-[11px] leading-relaxed text-muted">{m.notice}</p>
              )}
            </div>
          ),
        )}

        {loading && (
          <div className="animate-fade-in max-w-[80%] rounded-2xl rounded-bl-md border border-line bg-white/[0.025] px-4 py-3.5">
            <div className="flex items-center gap-2 text-xs text-fg/90">
              <span className="flex gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mint [animation-delay:0ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mint [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-mint [animation-delay:300ms]" />
              </span>
              Crunching the indicators…
            </div>
          </div>
        )}
      </div>

      {/* suggestions */}
      <div className="flex gap-2 overflow-x-auto border-t border-line px-4 py-3 no-scrollbar sm:px-5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => send(s)}
            className="shrink-0 rounded-full border border-line bg-white/[0.02] px-3 py-1.5 text-xs text-fg/90 transition-colors hover:border-mint/30 hover:text-mint disabled:cursor-not-allowed disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      {/* composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-center gap-2 border-t border-line bg-ink/60 p-3 sm:p-4"
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          disabled={loading}
          placeholder="Ask about any market — e.g. “Compare BTCUSD and ETHUSD”"
          aria-label="Message the AI analyst"
          className="min-w-0 flex-1 rounded-xl border border-line bg-ink/80 px-4 py-3 text-sm text-fg placeholder:text-muted/90 focus:border-mint/40 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="btn btn-primary !h-11 !w-11 !p-0 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <IconArrow className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
