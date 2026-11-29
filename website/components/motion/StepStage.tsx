"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { StoryPhone, type PhoneStep } from "./StoryPhone";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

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

/**
 * Steps 1 to 3. On desktop the phone stays pinned and swaps state at each third of the scroll.
 * On mobile the three steps stack, each with its own phone.
 */
export function StepStage() {
  const ref = useRef<HTMLElement>(null);
  const [idx, setIdx] = useState(0);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });

  useMotionValueEvent(p, "change", (v) => {
    setIdx(v < 1 / 3 ? 0 : v < 2 / 3 ? 1 : 2);
  });

  return (
    <>
      <section ref={ref} id="how" className="relative hidden md:block md:h-[300vh]" aria-label="How it works">
        <div className="sticky top-0 mx-auto grid h-screen max-w-6xl grid-cols-12 items-center gap-10 px-8">
          <div className="col-span-6">
            <p className="text-sm font-semibold text-accent-text">{idx + 1} of 3</p>
            <AnimatePresence mode="wait">
              <motion.div
                key={idx}
                className="mt-4"
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -40, opacity: 0 }}
                transition={{ duration: 0.55, ease: EASE }}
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

      <section className="px-6 py-20 md:hidden" aria-label="How it works, steps">
        {STEPS.map((s, i) => (
          <div key={s.step} className="mb-20">
            <p className="font-display text-6xl font-semibold text-accent-text">{i + 1}</p>
            <h2 className="mt-4 font-display text-3xl font-semibold leading-[1.1] tracking-tight text-ink">
              {s.title}
            </h2>
            <p className="mt-4 text-lg leading-8 text-dim">{s.body}</p>
            <div className="mt-8 flex justify-center">
              <StoryPhone step={s.step} />
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
