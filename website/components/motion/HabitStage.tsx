"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { StoryPhone } from "./StoryPhone";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const HEADLINE = ["Your", "money", "habits,", "built", "one", "day", "at", "a", "time"];

/**
 * Scenes 1 and 2. On desktop the stage pins: the headline gives way to the habit line,
 * and the phone shrinks as the jar drops in. On mobile (below md) CSS neutralises the
 * scroll transforms, so everything stacks in normal flow.
 */
export function HabitStage() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });

  const phoneScale = useTransform(p, [0, 0.42], reduce ? [1, 1] : [1, 0.86]);
  const heroOpacity = useTransform(p, [0.26, 0.4], [1, 0]);
  const heroY = useTransform(p, [0.26, 0.4], [0, -36]);
  const habitOpacity = useTransform(p, [0.4, 0.52], [0, 1]);
  const habitY = useTransform(p, [0.4, 0.52], [36, 0]);
  const jarY = useTransform(p, [0.42, 0.6], reduce ? [0, 0] : [-200, 0]);

  return (
    <section ref={ref} className="relative md:h-[300vh]" aria-label="Your money habits">
      <div className="mx-auto grid max-w-6xl gap-14 px-6 pb-20 pt-16 md:sticky md:top-0 md:h-screen md:grid-cols-12 md:items-center md:gap-10 md:px-8 md:py-0">
        <div className="relative md:col-span-6 md:h-[440px]">
          <motion.div
            style={{ opacity: heroOpacity, y: heroY }}
            className="max-md:![opacity:1] max-md:![transform:none] md:absolute md:inset-0 md:flex md:flex-col md:justify-center"
          >
            <h1 className="font-display text-5xl font-semibold leading-[1.02] tracking-[-0.035em] text-ink md:text-6xl lg:text-[4.5rem]">
              {HEADLINE.map((w, i) => (
                <motion.span
                  key={`${w}-${i}`}
                  className="mr-[0.22em] inline-block"
                  initial={{ y: "0.7em", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.8, delay: 0.1 + i * 0.07, ease: EASE }}
                >
                  {w}
                </motion.span>
              ))}
            </h1>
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

          <motion.div
            style={{ opacity: habitOpacity, y: habitY }}
            className="mt-16 max-md:![opacity:1] max-md:![transform:none] md:absolute md:inset-0 md:mt-0 md:flex md:flex-col md:justify-end"
          >
            <p className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-ink md:text-5xl">
              Access is not the problem. <span className="text-accent-text">Habit is.</span>
            </p>
            <motion.div
              style={{ y: jarY }}
              className="mt-10 w-40 max-md:![transform:none] md:absolute md:left-0 md:top-0 md:mt-0 md:w-36"
            >
              <Image src="/art/savings-jar.svg" alt="" width={200} height={380} unoptimized className="h-auto w-full" />
            </motion.div>
          </motion.div>
        </div>

        <div className="flex flex-col items-center md:col-span-6 md:items-end">
          <StoryPhone step="hero" scale={phoneScale} tilt className="max-md:![transform:none]" />
        </div>
      </div>
    </section>
  );
}
