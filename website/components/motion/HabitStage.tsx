"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { StoryPhone } from "./StoryPhone";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const HEADLINE = "Your money habits, built one day at a time";

/** The opening story shifts from the daily habit to the phone demo. Reduced-motion users get both, stacked. */
export function HabitStage() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion() ?? false;
  const { scrollYProgress: progress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  const phoneScale = useTransform(progress, [0, 0.42], reduce ? [1, 1] : [1, 0.93]);
  const heroOpacity = useTransform(progress, [0.26, 0.4], reduce ? [1, 1] : [1, 0]);
  const heroY = useTransform(progress, [0.26, 0.4], reduce ? [0, 0] : [0, -18]);
  const habitOpacity = useTransform(progress, [0.4, 0.52], reduce ? [1, 1] : [0, 1]);
  const habitY = useTransform(progress, [0.4, 0.52], reduce ? [0, 0] : [12, 0]);
  const jarY = useTransform(progress, [0.42, 0.6], reduce ? [0, 0] : [-140, 0]);

  const sectionClass = reduce ? "relative" : "relative md:h-[300vh]";
  const stageClass = reduce
    ? "mx-auto grid max-w-6xl gap-14 px-6 py-16 md:grid-cols-12 md:items-start md:gap-10 md:px-8"
    : "mx-auto grid max-w-6xl gap-14 px-6 pb-20 pt-16 md:sticky md:top-0 md:h-screen md:grid-cols-12 md:items-center md:gap-10 md:px-8 md:py-0";
  const copyClass = reduce ? "flex flex-col gap-12 md:col-span-6" : "relative md:col-span-6 md:h-[440px]";
  const heroClass = reduce
    ? "relative"
    : "md:absolute md:inset-0 md:flex md:flex-col md:justify-center";
  const habitClass = reduce
    ? "relative"
    : "md:absolute md:inset-0 md:flex md:flex-col md:justify-end";
  const jarClass = reduce ? "mt-8 w-36" : "mt-8 w-36 md:absolute md:left-0 md:top-0 md:mt-0";

  return (
    <section ref={ref} className={sectionClass} aria-label="Your money habits">
      <div className={stageClass}>
        <div className={copyClass}>
          <motion.div
            style={{ opacity: heroOpacity, y: heroY }}
            className={heroClass}
          >
            <motion.h1
              className="font-display text-5xl font-semibold leading-[1.02] tracking-[-0.035em] text-ink md:text-6xl lg:text-[4.5rem]"
              initial={reduce ? false : { opacity: 0.96, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : 0.32, ease: EASE }}
            >
              {HEADLINE}
            </motion.h1>
            <p className="mt-6 max-w-md text-lg leading-8 text-dim">
              FinStreak is a personal finance app for how India earns. Two minutes a day builds your money habit.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#download"
                className="inline-flex h-12 items-center rounded-full bg-accent px-7 font-semibold text-on-accent transition-transform active:scale-[0.98]"
              >
                Join the Waitlist
              </a>
              <a
                href="#how"
                className="inline-flex h-12 items-center rounded-full border border-rule px-6 font-semibold text-ink transition-colors hover:border-ink"
              >
                See how it works
              </a>
            </div>
          </motion.div>

          <motion.div style={{ opacity: habitOpacity, y: habitY }} className={habitClass}>
            <p className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-ink md:text-5xl">
              Access is not the problem. <span className="text-accent-text">Habit is.</span>
            </p>
            <motion.div style={{ y: jarY }} className={jarClass}>
              <Image src="/art/savings-jar.svg" alt="" width={200} height={380} unoptimized className="h-auto w-full" />
            </motion.div>
          </motion.div>
        </div>

        <div className="flex flex-col items-center md:col-span-6 md:items-end">
          <StoryPhone step="hero" scale={phoneScale} tilt={!reduce} />
        </div>
      </div>
    </section>
  );
}
