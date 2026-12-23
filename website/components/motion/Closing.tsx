"use client";

import { useRef } from "react";
import Image from "next/image";
import { Check } from "@phosphor-icons/react";
import { motion, useScroll, useTransform } from "motion/react";
import { Waitlist } from "@/components/Waitlist";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Pricing exactly as on the live site. */
const FREE = [
  "OTP login, no account needed",
  "Base FinScore (40 foundation points)",
  "R-Streak tracking",
  "One financial goal",
  "Manual transaction entry",
  "Daily reconciliation",
  "Basic financial insights",
];

const PLUS = [
  "Everything in Free",
  "Full FinScore, all 10 categories unlocked",
  "SMS & UPI auto-capture",
  "Unlimited financial goals",
  "Budget planning & alerts",
  "Investment habit tracking",
  "Advanced insights & monthly reports",
  "Priority support",
];

const TAGLINE = "Check your money. Every day. Build the habit. Grow your score.";

/** Scene 9: the two cards, then a full-bleed green screen where the tagline types on and the logo settles. */
export function Closing() {
  const endRef = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: endRef, offset: ["start end", "end end"] });

  const typed = useTransform(p, (v: number) => {
    const f = Math.min(1, Math.max(0, (v - 0.15) / 0.6));
    return TAGLINE.slice(0, Math.round(f * TAGLINE.length));
  });
  const logoScale = useTransform(p, [0.6, 0.9], [0.7, 1]);

  return (
    <>
      <section id="pricing" className="mx-auto max-w-6xl px-6 py-32 md:px-8">
        <motion.h2
          className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-5xl"
          initial={{ y: 30 }}
          whileInView={{ y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          Built for how India actually earns.
        </motion.h2>

        <div className="mt-16 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[5fr_7fr]">
          <motion.div
            initial={{ y: 40 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.8, ease: EASE }}
            className="flex flex-col rounded-[var(--r)] border border-rule bg-surface p-8 sm:p-10"
          >
            <h3 className="font-display text-2xl font-semibold text-ink">Free</h3>
            <p className="mt-5 flex items-baseline gap-3">
              <span className="font-display text-6xl font-semibold tracking-tight text-ink tnum">₹0</span>
              <span className="text-dim">forever</span>
            </p>
            <p className="mt-3 text-dim">Enough to start your FinScore and R-Streak.</p>
            <ul className="mt-8 space-y-3">
              {FREE.map((f) => (
                <li key={f} className="flex gap-3">
                  <Check size={20} weight="bold" className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
            <a href="#download" className="btn btn-ghost mt-10 self-start">
              Join the Waitlist
            </a>
          </motion.div>

          <motion.div
            initial={{ x: 60 }}
            whileInView={{ x: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.8, delay: 0.15, ease: EASE }}
            className="flex flex-col rounded-[var(--r)] bg-gold p-8 text-[#0c1a14] max-lg:![transform:none] sm:p-10"
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-2xl font-semibold">FinStreak+</h3>
              <span className="rounded-full bg-white/50 px-3 py-1 text-sm font-semibold">Premium</span>
            </div>
            <p className="mt-5 flex items-baseline gap-3">
              <span className="font-display text-6xl font-semibold tracking-tight tnum">₹199</span>
              <span>for 30 days</span>
            </p>
            <p className="mt-1 text-sm">or ₹1,499 for 365 days · No automatic renewal</p>
            <p className="mt-3">Full FinScore and automated transaction capture.</p>
            <ul className="mt-8 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              {PLUS.map((f) => (
                <li key={f} className="flex gap-3">
                  <Check size={20} weight="bold" className="mt-0.5 shrink-0" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
            <a href="#download" className="btn btn-white mt-10 self-start">
              Join the Waitlist
            </a>
          </motion.div>
        </div>
      </section>

      <section ref={endRef} id="download" className="bg-accent text-on-accent">
        <div className="mx-auto flex min-h-[90vh] max-w-6xl flex-col justify-center gap-12 px-6 py-24 md:px-8">
          <motion.div style={{ scale: logoScale }} className="w-20">
            <Image src="/brand/finstreak-app-icon.svg" alt="FinStreak" width={80} height={80} unoptimized className="h-auto w-full rounded-2xl" />
          </motion.div>
          <motion.p className="min-h-[3.3em] font-display text-4xl font-semibold leading-[1.1] tracking-tight md:text-6xl">
            {typed}
          </motion.p>
          <div>
            <Waitlist />
          </div>
        </div>
      </section>
    </>
  );
}
