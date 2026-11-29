"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Phone, OtpScreen, ReconcileScreen, ScoreScreen } from "./Phone";

const steps = [
  {
    title: "Sign up with your phone",
    body: "No lengthy forms. Enter your number, verify with OTP, and FinStreak connects to your SMS and UPI history to pick up transactions automatically.",
    Screen: OtpScreen,
  },
  {
    title: "Reconcile once a day",
    body: "Spend two minutes confirming today's transactions. That daily check-in is your R-Streak, the core habit that builds awareness over weeks and months.",
    Screen: ReconcileScreen,
  },
  {
    title: "Watch your FinScore rise",
    body: "Every good financial action updates your FinScore in real time across 10 categories. Know exactly where you stand and what to work on next.",
    Screen: ScoreScreen,
  },
];

/** Steps scroll on the left; one phone stays pinned on the right and swaps screens. */
export function Steps() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  const reduce = useReducedMotion();

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }
      },
      { rootMargin: "-42% 0px -42% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const Active = steps[active].Screen;

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_auto] lg:gap-24">
      <ol className="space-y-16 lg:space-y-0">
        {steps.map((s, i) => (
          <li
            key={s.title}
            data-i={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="flex flex-col gap-8 lg:min-h-[62vh] lg:justify-center"
          >
            <div className={`transition-opacity duration-500 ${active === i ? "lg:opacity-100" : "lg:opacity-35"}`}>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent text-sm font-semibold text-on-accent tnum">
                {i + 1}
              </span>
              <h3 className="mt-5 text-3xl sm:text-4xl">{s.title}</h3>
              <p className="mt-4 max-w-[44ch] text-lg text-dim">{s.body}</p>
            </div>
            <div className="lg:hidden">
              <Phone className="mx-auto">
                <s.Screen />
              </Phone>
            </div>
          </li>
        ))}
      </ol>
      <div className="relative hidden lg:block">
        <div className="sticky top-[calc(50vh-270px)]">
          <Phone>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active}
                className="h-full"
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <Active />
              </motion.div>
            </AnimatePresence>
          </Phone>
        </div>
      </div>
    </div>
  );
}
