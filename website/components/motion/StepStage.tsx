"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { StoryPhone, type PhoneStep } from "./StoryPhone";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STEPS: { step: PhoneStep; title: string; body: string }[] = [
  {
    step: "signup",
    title: "Sign up with your phone. No lengthy forms.",
    body: "Enter your number, verify with the code we text you, and FinStreak picks up your SMS and UPI history.",
  },
  {
    step: "reconcile",
    title: "Reconcile once a day. Two minutes.",
    body: "Confirm today's transactions. That daily check-in is your R-Streak, the habit that builds awareness over time.",
  },
  {
    step: "score",
    title: "Every good financial action updates your FinScore.",
    body: "Watch the score rise across 10 categories, and see exactly what to work on next.",
  },
];

/** Scroll selects a step; the phone stays fixed and pushes to the next product screen once per step. */
export function StepStage() {
  const ref = useRef<HTMLElement>(null);
  const [idx, setIdx] = useState(0);
  const reduce = useReducedMotion() ?? false;
  const { scrollYProgress: progress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  useMotionValueEvent(progress, "change", (value) => {
    if (reduce) return;
    setIdx(value < 1 / 3 ? 0 : value < 2 / 3 ? 1 : 2);
  });

  return (
    <>
      <section
        ref={ref}
        id="how"
        className={reduce ? "hidden" : "relative hidden md:block md:h-[300vh]"}
        aria-label="How it works"
      >
        <div className="sticky top-0 mx-auto grid h-screen max-w-6xl grid-cols-12 items-center gap-10 px-8">
          <div className="col-span-6">
            <p className="text-sm font-semibold text-accent-text">{idx + 1} of 3</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={idx}
                className="mt-4"
                initial={reduce ? false : { y: 6, opacity: 0.96 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduce ? undefined : { y: -6, opacity: 0.96 }}
                transition={{ duration: reduce ? 0 : 0.24, ease: EASE }}
              >
                <p className="font-display text-7xl font-semibold text-accent-text">{idx + 1}</p>
                <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.1] tracking-tight text-ink">
                  {STEPS[idx].title}
                </h2>
                <p className="mt-5 max-w-md text-lg leading-8 text-dim">{STEPS[idx].body}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="col-span-6 flex justify-end">
            <StoryPhone step={STEPS[idx].step} />
          </div>
        </div>
      </section>

      <section className={reduce ? "px-6 py-20" : "px-6 py-20 md:hidden"} aria-label="How it works, steps">
        {STEPS.map((item, i) => (
          <div key={item.step} className="mb-20">
            <p className="font-display text-6xl font-semibold text-accent-text">{i + 1}</p>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.1] tracking-tight text-ink">
              {item.title}
            </h2>
            <p className="mt-4 text-lg leading-8 text-dim">{item.body}</p>
            <div className="mt-8 flex justify-center">
              <StoryPhone step={item.step} />
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
