"use client";

import { useRef } from "react";
import { motion, type MotionValue, useScroll, useTransform } from "motion/react";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Gig payouts scatter in from different directions, then line up on their own. */
const GIGS = [
  { label: "Swiggy", amt: "+₹1,240", from: { x: -150, y: -70, r: -9 } },
  { label: "Ola", amt: "+₹520", from: { x: 130, y: 60, r: 7 } },
  { label: "Urban Company", amt: "+₹700", from: { x: -60, y: 120, r: -4 } },
];

function GigChip({
  p,
  label,
  amt,
  from,
}: {
  p: MotionValue<number>;
  label: string;
  amt: string;
  from: { x: number; y: number; r: number };
}) {
  const x = useTransform(p, [0.12, 0.5, 0.7], [from.x, from.x * 0.3, 0]);
  const y = useTransform(p, [0.12, 0.5, 0.7], [from.y, from.y * 0.2, 0]);
  const rotate = useTransform(p, [0.12, 0.5, 0.7], [from.r, from.r * 0.2, 0]);
  return (
    <motion.div
      style={{ x, y, rotate }}
      className="flex items-center justify-between rounded-xl border border-rule bg-surface px-4 py-3 text-sm max-md:![transform:none]"
    >
      <span className="font-medium text-ink">{label} payout</span>
      <span className="font-semibold tnum text-ink">{amt}</span>
    </motion.div>
  );
}

export function Problem() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end start"] });

  const slipOpacity = useTransform(p, [0.5, 0.72], [1, 0.22]);
  const slipRotate = useTransform(p, [0.2, 0.3, 0.42, 0.5], [0, -2.5, 2, 0]);

  return (
    <section ref={ref} className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-16 px-6 py-32 md:grid-cols-2 md:px-8">
      <div>
        <motion.div
          style={{ opacity: slipOpacity, rotate: slipRotate }}
          className="rounded-3xl border border-rule bg-surface p-7"
        >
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
        </motion.div>

        <div className="mt-8 grid gap-3">
          {GIGS.map((g) => (
            <GigChip key={g.label} p={p} label={g.label} amt={g.amt} from={g.from} />
          ))}
        </div>
      </div>

      <motion.div
        initial={{ y: 30 }}
        whileInView={{ y: 0 }}
        viewport={{ once: true, amount: 0.5 }}
        transition={{ duration: 0.8, ease: EASE }}
      >
        <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-5xl">
          Irregular income needs a different rhythm.
        </h2>
        <p className="mt-6 max-w-md text-lg leading-8 text-dim">
          Not a monthly statement, a two-minute daily check.
        </p>
      </motion.div>
    </section>
  );
}
