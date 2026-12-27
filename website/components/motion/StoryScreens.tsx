"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Fire } from "@phosphor-icons/react";
import { Ring } from "@/components/Phone";
import { CountUp } from "@/components/CountUp";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const TRANSACTIONS = [
  { who: "Swiggy payout", amt: "1,240" },
  { who: "Urban Company", amt: "700" },
  { who: "UPI from Meera", amt: "400" },
];
const CATEGORIES = ["Income Stability", "Savings Discipline", "Expense Discipline", "Budget Discipline"];

function entrance(play: boolean, reduce: boolean) {
  return play && !reduce ? { opacity: 0.94, x: 7 } : false;
}

function inViewMotion(play: boolean, reduce: boolean, delay = 0) {
  return {
    initial: entrance(play, reduce),
    whileInView: { opacity: 1, x: 0 },
    viewport: { once: true, amount: 0.3 },
    transition: { duration: reduce || !play ? 0 : 0.24, delay: reduce || !play ? 0 : delay, ease: EASE },
  };
}

/** Home: the ledger rows settle in once, and the total counts only when the phone is in view. */
export function HeroScreen({ play = true }: { play?: boolean }) {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className="flex h-full flex-col gap-2 px-4 pb-3">
      <div className="flex items-center justify-between text-[11px] text-[var(--a-dim)]">
        <span>Mon, 6 Oct</span>
        <span className="font-semibold text-[var(--a-ink)]">FinStreak</span>
      </div>
      <p className="text-[17px] font-semibold tracking-tight">Good morning, Thiru</p>

      <div className="flex items-center gap-3 rounded-2xl bg-[var(--a-soft)] p-2.5">
        <Ring value={74} size={84} stroke={8} />
        <div>
          <p className="text-[11px] font-medium text-[var(--a-dim)]">FinScore</p>
          <p className="mt-0.5 text-[12px] leading-snug">Your overall financial health, out of 100.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--a-rule)] p-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium text-[var(--a-dim)]">R-Streak</p>
          <p className="flex items-center gap-1 text-[12px] font-semibold tnum">
            <Fire size={14} weight="fill" className="text-[var(--a-acc)]" aria-hidden />
            18 days
          </p>
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1.5">
          {DAYS.map((day, i) => (
            <span
              key={i}
              className={`grid h-5 place-items-center rounded-md text-[10px] font-semibold ${
                i < 6 ? "bg-[var(--a-acc)] text-white" : "bg-[var(--a-soft)] text-[var(--a-dim)]"
              }`}
            >
              {day}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-auto">
        <p className="mb-1 text-[11px] font-medium text-[var(--a-dim)]">Today&apos;s Reconciliation</p>
        <ul className="space-y-1.5">
          {TRANSACTIONS.map((txn, i) => (
            <motion.li
              key={txn.who}
              className="flex items-center justify-between rounded-xl border border-[var(--a-rule)] px-3 py-1.5"
              {...inViewMotion(play, reduce, Math.min(i * 0.045, 0.09))}
            >
              <span className="text-[12.5px] font-medium">{txn.who}</span>
              <span className="text-[12.5px] font-semibold tnum">+₹{txn.amt}</span>
            </motion.li>
          ))}
        </ul>
        <div className="mt-1.5 rounded-xl bg-[var(--a-soft)] p-2.5">
          <p className="text-[11px] text-[var(--a-dim)]">Total in</p>
          <p className="text-[20px] font-semibold tracking-tight tnum">
            ₹<CountUp to={2340} indian animated={play} />
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--a-dim)]">3 txns, read from SMS and UPI.</p>
        </div>
      </div>
    </div>
  );
}

/** Step 1: the OTP is already complete; just the input rows arrive in a short, one-time pass. */
export function SignupScreen({ play = true }: { play?: boolean }) {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-4">
      <div className="mt-6 grid h-10 w-10 place-items-center rounded-xl bg-[var(--a-acc)] text-[18px] font-bold text-white">F</div>
      <p className="mt-2 text-[19px] font-semibold leading-tight tracking-tight">Enter your number</p>
      <p className="text-[11.5px] text-[var(--a-dim)]">We&apos;ll text you a code. No lengthy forms.</p>
      <div className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--a-rule)] px-3 py-2.5 text-[13px]">
        <span className="font-medium">+91</span>
        <span className="tnum">98765 43210</span>
      </div>
      <p className="mt-1 text-[11px] font-medium text-[var(--a-dim)]">OTP</p>
      <div className="grid grid-cols-4 gap-2">
        {["4", "8", "2", "1"].map((digit, i) => (
          <motion.span
            key={i}
            className="grid h-11 place-items-center rounded-xl bg-[var(--a-soft)] text-[17px] font-semibold tnum"
            {...inViewMotion(play, reduce, i * 0.04)}
          >
            {digit}
          </motion.span>
        ))}
      </div>
      <div className="flex items-center justify-center">
        <motion.span
          className="grid h-9 w-9 place-items-center rounded-full bg-[var(--a-acc)] text-white"
          {...inViewMotion(play, reduce, 0.08)}
        >
          <Check size={18} weight="bold" aria-hidden />
        </motion.span>
      </div>
      <div className="flex gap-2">
        <motion.span className="rounded-lg bg-[var(--a-soft)] px-2.5 py-1.5 text-[11px] font-medium" {...inViewMotion(play, reduce, 0.04)}>
          SMS +₹1,240
        </motion.span>
        <motion.span className="rounded-lg bg-[var(--a-soft)] px-2.5 py-1.5 text-[11px] font-medium" {...inViewMotion(play, reduce, 0.08)}>
          UPI +₹400
        </motion.span>
      </div>
      <div className="mt-auto rounded-xl bg-[var(--a-acc)] py-3 text-center text-[13px] font-semibold text-white">Verify</div>
    </div>
  );
}

/** Step 2: the daily reconciliation list loads, then the total and streak update. */
export function ReconcileStory({ play = true }: { play?: boolean }) {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-4">
      <div className="flex items-center justify-between">
        <p className="text-[17px] font-semibold tracking-tight">Today&apos;s Reconciliation</p>
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
          <circle cx="17" cy="17" r="13" fill="none" stroke="var(--a-soft)" strokeWidth="4" />
          <motion.circle
            cx="17"
            cy="17"
            r="13"
            fill="none"
            stroke="var(--a-acc)"
            strokeWidth="4"
            strokeLinecap="round"
            transform="rotate(-90 17 17)"
            initial={play && !reduce ? { pathLength: 0 } : false}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: reduce || !play ? 0 : 0.55, ease: EASE }}
          />
        </svg>
      </div>
      <p className="-mt-1.5 text-[11px] text-[var(--a-dim)]">Confirm what came in today.</p>

      <ul className="mt-1 space-y-2">
        {TRANSACTIONS.map((txn, i) => (
          <motion.li
            key={txn.who}
            className="flex items-center justify-between rounded-xl border border-[var(--a-rule)] px-3 py-2.5"
            {...inViewMotion(play, reduce, Math.min(i * 0.05, 0.1))}
          >
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--a-acc)] text-white">
                <Check size={14} weight="bold" aria-hidden />
              </span>
              <span className="text-[12.5px] font-medium">{txn.who}</span>
            </div>
            <span className="text-[12.5px] font-semibold tnum">+₹{txn.amt}</span>
          </motion.li>
        ))}
      </ul>

      <div className="mt-auto rounded-xl bg-[var(--a-soft)] p-3.5">
        <p className="text-[11px] text-[var(--a-dim)]">Total in</p>
        <p className="text-[22px] font-semibold tracking-tight tnum">₹<CountUp to={2340} indian animated={play} /></p>
        <p className="mt-1 text-[11px] text-[var(--a-dim)]">3 txns, read from SMS and UPI.</p>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-[var(--a-rule)] px-3 py-2.5 text-[12px]">
        <span className="flex items-center gap-1.5 font-semibold">
          <Fire size={14} weight="fill" className="text-[var(--a-acc)]" aria-hidden />
          R-Streak
        </span>
        <span className="font-semibold tnum">18 days</span>
      </div>
    </div>
  );
}

/** Step 3: the score arc draws once, and category rows settle without a bounce. */
export function ScoreStory({ play = true }: { play?: boolean }) {
  const reduce = useReducedMotion() ?? false;
  const arc = "M 20 100 A 80 80 0 0 1 180 100";
  return (
    <div className="flex h-full flex-col items-center gap-3 px-4 pb-4">
      <p className="self-start text-[17px] font-semibold tracking-tight">Your FinScore</p>
      <svg viewBox="0 0 200 128" className="mt-2 w-[200px]" role="img" aria-label="FinScore 74 out of 100">
        <path d={arc} fill="none" stroke="var(--a-soft)" strokeWidth="14" strokeLinecap="round" />
        <motion.path
          d={arc}
          fill="none"
          stroke="var(--a-acc)"
          strokeWidth="14"
          strokeLinecap="round"
          initial={play && !reduce ? { pathLength: 0 } : false}
          whileInView={{ pathLength: 0.74 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: reduce || !play ? 0 : 0.65, ease: EASE }}
        />
        <motion.g
          style={{ transformOrigin: "100px 100px" }}
          initial={play && !reduce ? { rotate: -90 } : false}
          whileInView={{ rotate: -90 + 0.74 * 180 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: reduce || !play ? 0 : 0.65, ease: EASE }}
        >
          <line x1="100" y1="100" x2="100" y2="36" stroke="var(--a-ink)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="100" cy="100" r="5" fill="var(--a-ink)" />
        </motion.g>
        <motion.text
          x="100"
          y="124"
          textAnchor="middle"
          fontSize="24"
          fontWeight="650"
          fill="var(--a-ink)"
          className="tnum"
          initial={play && !reduce ? { opacity: 0.92 } : false}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: reduce || !play ? 0 : 0.22, delay: play ? 0.12 : 0, ease: EASE }}
        >
          74
        </motion.text>
      </svg>

      <ul className="mt-1 grid w-full gap-1.5">
        {CATEGORIES.map((category, i) => (
          <motion.li
            key={category}
            className="flex items-center justify-between rounded-lg bg-[var(--a-soft)] px-3 py-2 text-[12px] font-medium"
            {...inViewMotion(play, reduce, Math.min(i * 0.04, 0.12))}
          >
            {category}
            <ArrowRight size={13} aria-hidden className="text-[var(--a-dim)]" />
          </motion.li>
        ))}
      </ul>

      <p className="mt-auto rounded-full bg-[var(--gold)] px-3 py-1 text-[11px] font-semibold text-[#0c1a14]">6 more in FinStreak+</p>
    </div>
  );
}
