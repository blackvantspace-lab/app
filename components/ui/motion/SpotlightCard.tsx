"use client";

import { useRef, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/format";

type Props = {
  children: ReactNode;
  className?: string;
};

export function SpotlightCard({ children, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<number | null>(null);

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
      el.style.setProperty("--spot-o", "1");
    });
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    if (frame.current) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    el.style.setProperty("--spot-o", "0");
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={cn("relative overflow-hidden", className)}
      style={{ ["--mx" as string]: "50%", ["--my" as string]: "0%", ["--spot-o" as string]: "0" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: "var(--spot-o)",
          background:
            "radial-gradient(420px circle at var(--mx) var(--my), rgba(0, 229, 204,0.13), transparent 62%)",
        }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}
