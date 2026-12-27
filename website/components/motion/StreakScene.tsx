"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { CountUp } from "@/components/CountUp";
import { StreakWeek } from "@/components/Reveal";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** A single section reveal, with the streak week filling left to right once. */
export function StreakScene() {
  const reduce = useReducedMotion() ?? false;
  return (
    <motion.section
      id="streak"
      className="mx-auto grid max-w-6xl items-center gap-16 px-6 py-32 md:grid-cols-2 md:px-8"
      initial={reduce ? false : { opacity: 0.97, y: 7 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduce ? 0 : 0.34, ease: EASE }}
    >
      <div>
        <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-5xl">
          One small action, done every day, builds financial discipline.
        </h2>
        <div className="mt-12">
          <StreakWeek days={["M", "T", "W", "T", "F", "S", "S"]} />
        </div>
      </div>

      <div className="rounded-[var(--r)] border border-rule bg-surface p-7">
        <Image src="/art/consistency-calendar.svg" alt="" width={399} height={285} unoptimized className="h-auto w-full" />
        <p className="mt-8 font-display text-7xl font-semibold tracking-tight tnum">
          <CountUp to={18} />{" "}
          <span className="text-xl font-medium tracking-normal text-dim">Day R-Streak</span>
        </p>
      </div>
    </motion.section>
  );
}
