"use client";

import { motion, useReducedMotion } from "motion/react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const GIGS = [
  { label: "Swiggy payout", amt: "+₹1,240" },
  { label: "Ola payout", amt: "+₹520" },
  { label: "Urban Company payout", amt: "+₹700" },
];

/** A once-only section entrance, then quiet content. No scroll-linked scattering or tilt. */
export function Problem() {
  const reduce = useReducedMotion() ?? false;
  return (
    <motion.section
      className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-16 px-6 py-32 md:grid-cols-2 md:px-8"
      initial={reduce ? false : { opacity: 0.97, y: 7 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduce ? 0 : 0.34, ease: EASE }}
    >
      <div>
        <div className="rounded-3xl border border-rule bg-surface p-7">
          <p className="text-sm font-semibold text-ink">Salary slip</p>
          <div className="mt-6 space-y-4 text-sm text-dim">
            <div className="flex justify-between border-b border-rule pb-3">
              <span>Pay date</span>
              <span>1st of the month</span>
            </div>
            <div className="flex justify-between border-b border-rule pb-3">
              <span>Pay cycle</span>
              <span>Monthly</span>
            </div>
            <div className="flex justify-between pb-1">
              <span>Income</span>
              <span>Fixed</span>
            </div>
          </div>
        </div>

        <ul className="mt-8 grid gap-3">
          {GIGS.map((gig, i) => (
            <motion.li
              key={gig.label}
              className="flex items-center justify-between rounded-xl border border-rule bg-surface px-4 py-3 text-sm"
              initial={reduce ? false : { x: 6, opacity: 0.96 }}
              whileInView={{ x: 0, opacity: 1 }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ duration: reduce ? 0 : 0.26, delay: Math.min(i * 0.045, 0.09), ease: EASE }}
            >
              <span className="font-medium text-ink">{gig.label}</span>
              <span className="font-semibold tnum text-ink">{gig.amt}</span>
            </motion.li>
          ))}
        </ul>
      </div>

      <div>
        <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-5xl">
          Irregular income needs a different rhythm.
        </h2>
        <p className="mt-6 max-w-md text-lg leading-8 text-dim">
          Not a monthly statement, a two-minute daily check.
        </p>
      </div>
    </motion.section>
  );
}
