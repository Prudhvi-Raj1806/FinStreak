"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useScroll, useTransform } from "motion/react";
import { CountUp } from "@/components/CountUp";
import { StreakWeek } from "@/components/Reveal";

/** Scene 8: the week ticks in left to right, the calendar flips forward, the counter rolls to 18. */
export function StreakScene() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const tilt = useTransform(p, [0.1, 0.6], [-24, 0]);

  return (
    <section ref={ref} id="streak" className="mx-auto grid max-w-6xl items-center gap-16 px-6 py-32 md:grid-cols-2 md:px-8">
      <div>
        <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-5xl">
          One small action, done every day, builds financial discipline.
        </h2>
        <div className="mt-12">
          <StreakWeek days={["M", "T", "W", "T", "F", "S", "S"]} />
        </div>
      </div>

      <div className="[perspective:1000px]">
        <motion.div style={{ rotateX: tilt }} className="rounded-[var(--r)] border border-rule bg-surface p-7">
          <Image src="/art/consistency-calendar.svg" alt="" width={399} height={285} unoptimized className="h-auto w-full" />
          <p className="mt-8 font-display text-7xl font-semibold tracking-tight tnum">
            <CountUp to={18} />{" "}
            <span className="text-xl font-medium tracking-normal text-dim">Day R-Streak</span>
          </p>
        </motion.div>
      </div>
    </section>
  );
}
