"use client";

import { useEffect, useRef } from "react";

export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return;

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    document.documentElement.classList.add("bv-cursor-on");

    let mx = -100;
    let my = -100;
    let rx = -100;
    let ry = -100;
    let raf = 0;
    let visible = false;
    let active = false;

    const render = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%) scale(${active ? 0.7 : 1})`;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${active ? 1.6 : 1})`;
      dot.style.opacity = visible ? "0.5" : "0";
      ring.style.opacity = visible ? "0.32" : "0";
      raf = requestAnimationFrame(render);
    };

    const onMove = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
      visible = true;
    };
    const onDown = () => {
      active = true;
    };
    const onUp = () => {
      active = false;
    };
    const onLeave = () => {
      visible = false;
    };
    const onOver = (e: Event) => {
      const t = e.target as HTMLElement | null;
      const interactive = t?.closest?.("a,button,[role='button'],input,textarea,select,[data-cursor='interactive']");
      const field = t?.closest?.("input,textarea,select,[contenteditable='true']");
      if (field) {
        dot.style.opacity = "0";
        ring.style.opacity = "0";
        visible = false;
        return;
      }
      ring.style.width = interactive ? "28px" : "20px";
      ring.style.height = interactive ? "28px" : "20px";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    document.addEventListener("mouseover", onOver, { passive: true });
    raf = requestAnimationFrame(render);

    return () => {
      document.documentElement.classList.remove("bv-cursor-on");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("mouseover", onOver);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div
        ref={dotRef}
        aria-hidden="true"
        className="bv-cursor pointer-events-none fixed left-0 top-0 z-[100] hidden h-1.5 w-1.5 rounded-full bg-mint mix-blend-screen shadow-[0_0_10px_2px_rgba(0,229,204,0.25)] transition-opacity duration-150 [will-change:transform,opacity] md:block"
        style={{ opacity: 0 }}
      />
      <div
        ref={ringRef}
        aria-hidden="true"
        className="bv-cursor pointer-events-none fixed left-0 top-0 z-[100] hidden h-5 w-5 rounded-full border border-mint/45 mix-blend-screen [transition:width_180ms_ease,height_180ms_ease] [will-change:transform,opacity] md:block"
        style={{ opacity: 0 }}
      />
    </>
  );
}
