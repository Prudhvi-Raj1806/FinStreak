"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useScroll, useTransform } from "motion/react";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Category names exactly as on the live site. */
const CATEGORIES = [
  "Income Stability",
  "Savings Discipline",
  "Expense Discipline",
  "Budget Discipline",
  "Debt Management",
  "Emergency Fund",
  "Investment Habit",
  "Streak Consistency",
  "Financial Goals",
  "Financial Learning",
];

/** Scene 7: Foundation (40, free) fills first, Performance (60, earned) fills as you keep scrolling. */
export function FinScoreScene() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end start"] });

  const foundation = useTransform(p, [0.12, 0.34], ["0%", "40%"]);
  const performance = useTransform(p, [0.34, 0.66], ["0%", "60%"]);
  const artScale = useTransform(p, [0.05, 0.4], [0.9, 1]);

  return (
    <section ref={ref} id="finscore" className="mx-auto max-w-6xl px-6 py-32 md:px-8">
      <div className="grid items-center gap-16 md:grid-cols-2">
        <div>
          <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-5xl">
            One score for your money discipline, built from small daily actions.
          </h2>

          <div className="mt-12">
            <div className="relative h-5 overflow-hidden rounded-full bg-soft">
              <motion.div className="absolute inset-y-0 left-0 bg-lime" style={{ width: foundation }} />
              <motion.div className="absolute inset-y-0 bg-accent" style={{ left: "40%", width: performance }} />
            </div>
            <div className="mt-4 flex justify-between text-sm">
              <span className="font-semibold text-ink">
                Foundation 40 <span className="font-normal text-dim">free</span>
              </span>
              <span className="font-semibold text-ink">
                Performance 60 <span className="font-normal text-dim">earned</span>
              </span>
            </div>
          </div>

          <motion.div style={{ scale: artScale }} className="mt-12 w-56">
            <Image src="/art/financial-growth.svg" alt="" width={280} height={300} unoptimized className="h-auto w-full" />
          </motion.div>
        </div>

        <ul className="grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map((c, i) => (
            <motion.li
              key={c}
              className="rounded-xl bg-soft px-4 py-3 text-sm font-medium text-ink"
              initial={{ y: 18, scale: 0.97 }}
              whileInView={{ y: 0, scale: 1, backgroundColor: ["#edf5ef", "#e3f3a6", "#edf5ef"] }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 0.6, delay: Math.floor(i / 2) * 0.22 + (i % 2) * 0.08, ease: EASE }}
            >
              {c}
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
