"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Check, Fire, Lock } from "@phosphor-icons/react";
import { Ring } from "@/components/Phone";
import { CountUp } from "@/components/CountUp";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const SPRING = { type: "spring" as const, stiffness: 420, damping: 22 };
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Scene 1: the home card. Transactions slide in, then the total counts up. */
const HERO_TXNS = [
  { who: "Swiggy payout", amt: "1,240" },
  { who: "Urban Company", amt: "700" },
  { who: "UPI from Meera", amt: "400" },
];

export function HeroScreen() {
  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-4">
      <div className="flex items-center justify-between text-[11px] text-[var(--a-dim)]">
        <span>Mon, 6 Oct</span>
        <span className="font-semibold text-[var(--a-ink)]">FinStreak</span>
      </div>
      <p className="text-[17px] font-semibold tracking-tight">Good morning, Thiru</p>

      <div className="flex items-center gap-4 rounded-2xl bg-[var(--a-soft)] p-3.5">
        <Ring value={74} size={92} stroke={9} />
        <div>
          <p className="text-[11px] font-medium text-[var(--a-dim)]">FinScore</p>
          <p className="mt-0.5 text-[12px] leading-snug">Your overall financial health, out of 100.</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--a-rule)] p-3.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium text-[var(--a-dim)]">R-Streak</p>
          <p className="flex items-center gap-1 text-[12px] font-semibold tnum">
            <Fire size={14} weight="fill" className="text-[var(--a-acc)]" aria-hidden />
            18 days
          </p>
        </div>
        <div className="mt-2.5 grid grid-cols-7 gap-1.5">
          {DAYS.map((d, i) => (
            <span
              key={i}
              className={`grid h-6 place-items-center rounded-md text-[10px] font-semibold ${
                i < 6 ? "bg-[var(--a-acc)] text-white" : "bg-[var(--a-soft)] text-[var(--a-dim)]"
              }`}
            >
              {d}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-auto">
        <p className="mb-1.5 text-[11px] font-medium text-[var(--a-dim)]">Today&apos;s Reconciliation</p>
        <ul className="space-y-2">
          {HERO_TXNS.map((t, i) => (
            <motion.li
              key={t.who}
              className="flex items-center justify-between rounded-xl border border-[var(--a-rule)] px-3 py-2.5"
              initial={{ x: 36, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ ...SPRING, delay: 0.3 + i * 0.22 }}
            >
              <span className="text-[12.5px] font-medium">{t.who}</span>
              <span className="text-[12.5px] font-semibold tnum">+₹{t.amt}</span>
            </motion.li>
          ))}
        </ul>
        <div className="mt-2 rounded-xl bg-[var(--a-soft)] p-3.5">
          <p className="text-[11px] text-[var(--a-dim)]">Total in</p>
          <p className="text-[22px] font-semibold tracking-tight tnum">
            ₹<CountUp to={2340} indian />
          </p>
          <p className="mt-1 text-[11px] text-[var(--a-dim)]">3 txns, read from SMS and UPI.</p>
        </div>
      </div>
    </div>
  );
}

/** Step 1: the number types in, the OTP boxes fill, a tick pops, and SMS and UPI chips land. */
const NUMBER = "98765 43210";
const OTP = ["4", "8", "2", "1"];

export function SignupScreen() {
  const [typed, setTyped] = useState(0);
  const done = typed >= NUMBER.length;

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setTyped((n) => n + 1), 80);
    return () => clearTimeout(t);
  }, [typed, done]);

  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-4">
      <div className="mt-6 grid h-10 w-10 place-items-center rounded-xl bg-[var(--a-acc)] text-[18px] font-bold text-white">
        F
      </div>
      <p className="mt-2 text-[19px] font-semibold leading-tight tracking-tight">Enter your number</p>
      <p className="text-[11.5px] text-[var(--a-dim)]">We&apos;ll text you a code. No lengthy forms.</p>
      <div className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--a-rule)] px-3 py-2.5 text-[13px]">
        <span className="font-medium">+91</span>
        <span className="tnum">{NUMBER.slice(0, typed)}</span>
      </div>
      <p className="mt-2 text-[11px] font-medium text-[var(--a-dim)]">OTP</p>
      <div className="grid grid-cols-4 gap-2">
        {OTP.map((d, i) => (
          <motion.span
            key={i}
            className="grid h-11 place-items-center rounded-xl bg-[var(--a-soft)] text-[17px] font-semibold tnum"
            animate={done ? { scale: 1, y: 0 } : { scale: 0.4, y: 14 }}
            transition={{ ...SPRING, delay: i * 0.16 }}
          >
            {done ? d : ""}
          </motion.span>
        ))}
      </div>
      <div className="flex items-center justify-center">
        <motion.span
          className="grid h-9 w-9 place-items-center rounded-full bg-[var(--a-acc)] text-white"
          animate={{ scale: done ? 1 : 0 }}
          transition={{ ...SPRING, delay: 0.9 }}
        >
          <Check size={18} weight="bold" aria-hidden />
        </motion.span>
      </div>
      <div className="flex gap-2">
        <motion.span
          className="rounded-lg bg-[var(--a-soft)] px-2.5 py-1.5 text-[11px] font-medium"
          initial={{ x: -60, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ ...SPRING, delay: 1.1 }}
        >
          SMS +₹1,240
        </motion.span>
        <motion.span
          className="rounded-lg bg-[var(--a-soft)] px-2.5 py-1.5 text-[11px] font-medium"
          initial={{ x: 60, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ ...SPRING, delay: 1.3 }}
        >
          UPI +₹400
        </motion.span>
      </div>
      <div className="mt-auto rounded-xl bg-[var(--a-acc)] py-3 text-center text-[13px] font-semibold text-white">
        Verify
      </div>
    </div>
  );
}

/** Step 2: three chips tick off with a bounce, the total locks, a ring closes, the streak ticks to 18. */
const RECON = [
  { who: "Swiggy payout", amt: "1,240" },
  { who: "Urban Company", amt: "700" },
  { who: "UPI from Meera", amt: "400" },
];

export function ReconcileStory() {
  const [streak, setStreak] = useState(17);

  useEffect(() => {
    const t = setTimeout(() => setStreak(18), 2600);
    return () => clearTimeout(t);
  }, []);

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
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.8, delay: 0.4, ease: EASE }}
          />
        </svg>
      </div>
      <p className="-mt-1.5 text-[11px] text-[var(--a-dim)]">Confirm what came in today.</p>

      <ul className="mt-1 space-y-2">
        {RECON.map((t, i) => (
          <li key={t.who} className="flex items-center justify-between rounded-xl border border-[var(--a-rule)] px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <motion.span
                className="grid h-7 w-7 place-items-center rounded-full bg-[var(--a-acc)] text-white"
                initial={{ scale: 0 }}
                animate={{ scale: [0, 1.18, 1] }}
                transition={{ duration: 0.6, delay: 0.5 + i * 0.7, times: [0, 0.6, 1], ease: EASE }}
              >
                <Check size={14} weight="bold" aria-hidden />
              </motion.span>
              <span className="text-[12.5px] font-medium">{t.who}</span>
            </div>
            <span className="text-[12.5px] font-semibold tnum">+₹{t.amt}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto rounded-xl bg-[var(--a-soft)] p-3.5">
        <p className="text-[11px] text-[var(--a-dim)]">Total in</p>
        <p className="flex items-center gap-2 text-[22px] font-semibold tracking-tight tnum">
          <span>
            ₹<CountUp to={2340} indian />
          </span>
          <motion.span
            className="inline-grid"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ ...SPRING, delay: 2.4 }}
          >
            <Lock size={16} weight="bold" className="text-[var(--a-acc)]" aria-hidden />
          </motion.span>
        </p>
        <p className="mt-1 text-[11px] text-[var(--a-dim)]">Locked for today. Sample data.</p>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-[var(--a-rule)] px-3 py-2.5 text-[12px]">
        <span className="flex items-center gap-1.5 font-semibold">
          <Fire size={14} weight="fill" className="text-[var(--a-acc)]" aria-hidden />
          R-Streak
        </span>
        <span className="relative inline-block h-[1.3em] overflow-hidden font-semibold tnum">
          <motion.span
            key={streak}
            className="block"
            initial={{ y: "100%" }}
            animate={{ y: "0%" }}
            transition={SPRING}
          >
            {streak} days
          </motion.span>
        </span>
      </div>
    </div>
  );
}

/** Step 3: a half gauge sweeps to 74, the four free categories pop in, and the FinStreak+ tag slides in last. */
const FREE_CATS = ["Income Stability", "Savings Discipline", "Expense Discipline", "Budget Discipline"];

export function ScoreStory() {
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
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 0.74 }}
          transition={{ duration: 1.6, delay: 0.3, ease: EASE }}
        />
        <motion.g
          style={{ transformOrigin: "100px 100px" }}
          initial={{ rotate: -90 }}
          animate={{ rotate: -90 + 0.74 * 180 }}
          transition={{ duration: 1.6, delay: 0.3, ease: EASE }}
        >
          <line x1="100" y1="100" x2="100" y2="36" stroke="var(--a-ink)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="100" cy="100" r="5" fill="var(--a-ink)" />
        </motion.g>
        <text x="100" y="124" textAnchor="middle" fontSize="24" fontWeight="650" fill="var(--a-ink)" className="tnum">
          74
        </text>
      </svg>

      <ul className="mt-1 grid w-full gap-1.5">
        {FREE_CATS.map((c, i) => (
          <motion.li
            key={c}
            className="flex items-center justify-between rounded-lg bg-[var(--a-soft)] px-3 py-2 text-[12px] font-medium"
            initial={{ scale: 0.6, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ ...SPRING, delay: 1.2 + i * 0.15 }}
          >
            {c}
            <ArrowRight size={13} aria-hidden className="text-[var(--a-dim)]" />
          </motion.li>
        ))}
      </ul>

      <motion.p
        className="mt-auto rounded-full bg-[var(--gold)] px-3 py-1 text-[11px] font-semibold text-[#0c1a14]"
        initial={{ y: 30 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, delay: 2.4, ease: EASE }}
      >
        6 more in FinStreak+
      </motion.p>
    </div>
  );
}
