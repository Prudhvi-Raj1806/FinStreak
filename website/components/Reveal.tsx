"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/** Enters from slightly below as it scrolls into view. */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0.96, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** The week row: each day fills in sequence, the way a streak builds. */
export function StreakWeek({ days }: { days: string[] }) {
  const reduce = useReducedMotion();
  return (
    <ul className="grid grid-cols-7 gap-2 sm:gap-3">
      {days.map((d, i) => (
        <motion.li
          key={i}
          className="grid aspect-square place-items-center rounded-[var(--r)] bg-accent text-lg font-semibold text-on-accent"
          initial={reduce ? false : { opacity: 0.92, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.8 }}
          transition={{ duration: 0.26, delay: i * 0.045, ease: [0.22, 1, 0.36, 1] }}
        >
          {d}
        </motion.li>
      ))}
    </ul>
  );
}
