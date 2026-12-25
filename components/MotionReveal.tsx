"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/format";

interface MotionRevealProps {
  children: React.ReactNode;
  className?: string;
  /** Delay before the reveal starts (seconds). */
  delay?: number;
  /** Reveal animation duration (seconds). Default 0.45s. */
  duration?: number;
  /** Initial Y offset (px) before reveal. */
  y?: number;
}

/**
 * Gentle viewport-reveal animation: fades in and slides up on the Y axis.
 * Plays once (`viewport.once: true`) so it does not re-trigger on scroll.
 * Safe to wrap existing layout — renders a single motion.div with no
 * margin/padding side effects unless a className is supplied.
 */
export function MotionReveal({
  children,
  className,
  delay = 0,
  duration = 0.45,
  y = 24,
}: MotionRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration, delay, ease: "easeOut" }}
      className={cn("min-h-[1px]", className)}
    >
      {children}
    </motion.div>
  );
}
