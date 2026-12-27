"use client";

import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

function format(v: number, decimals: number, indian: boolean) {
  if (!indian) return v.toFixed(decimals);
  return v.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Counts to `to` once on entering the viewport. Writes to the DOM directly, no React state. */
export function CountUp({
  to,
  decimals = 0,
  suffix = "",
  indian = false,
  animated = true,
}: {
  to: number;
  decimals?: number;
  suffix?: string;
  indian?: boolean;
  animated?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!animated || !inView || reduce || !ref.current) return;
    const el = ref.current;
    const controls = animate(0, to, {
      duration: 0.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = format(v, decimals, indian) + suffix;
      },
    });
    return () => controls.stop();
  }, [inView, reduce, to, decimals, suffix, indian, animated]);

  return (
    <span ref={ref} className="tabular-nums">
      {format(to, decimals, indian)}
      {suffix}
    </span>
  );
}
