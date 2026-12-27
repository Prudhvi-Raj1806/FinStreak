"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useInView, useReducedMotion } from "motion/react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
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

/** The score breakdown fills once on entry; category rows settle in a short, single stagger. */
export function FinScoreScene() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  const reduce = useReducedMotion() ?? false;
  const chartVisible = reduce || inView;

  return (
    <motion.section
      ref={ref}
      id="finscore"
      className="mx-auto max-w-6xl px-6 py-32 md:px-8"
      initial={reduce ? false : { opacity: 0.97, y: 7 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduce ? 0 : 0.34, ease: EASE }}
    >
      <div className="grid items-center gap-16 md:grid-cols-2">
        <div>
          <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-5xl">
            One score for your money discipline, built from small daily actions.
          </h2>

          <div className="mt-12">
            <div className="relative h-5 overflow-hidden rounded-full bg-soft">
              <motion.div
                className="absolute inset-y-0 left-0 bg-lime"
                initial={reduce ? false : { width: "0%" }}
                animate={{ width: chartVisible ? "40%" : "0%" }}
                transition={{ duration: reduce ? 0 : 0.62, ease: EASE }}
              />
              <motion.div
                className="absolute inset-y-0 bg-accent"
                style={{ left: "40%" }}
                initial={reduce ? false : { width: "0%" }}
                animate={{ width: chartVisible ? "60%" : "0%" }}
                transition={{ duration: reduce ? 0 : 0.62, delay: 0.06, ease: EASE }}
              />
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

          <div className="mt-12 w-56">
            <Image src="/art/financial-growth.svg" alt="" width={280} height={300} unoptimized className="h-auto w-full" />
          </div>
        </div>

        <ul className="grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map((category, i) => (
            <motion.li
              key={category}
              className="rounded-xl bg-soft px-4 py-3 text-sm font-medium text-ink"
              initial={reduce ? false : { y: 5, opacity: 0.96 }}
              animate={{ y: chartVisible ? 0 : 5, opacity: chartVisible ? 1 : 0.96 }}
              transition={{ duration: reduce ? 0 : 0.26, delay: reduce ? 0 : Math.min(i * 0.035, 0.14), ease: EASE }}
            >
              {category}
            </motion.li>
          ))}
        </ul>
      </div>
    </motion.section>
  );
}
