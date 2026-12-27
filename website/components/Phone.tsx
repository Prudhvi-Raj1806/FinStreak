"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Fire } from "@phosphor-icons/react";

/** Device frame. Screens inside are 250 x 520 CSS px. */
export function Phone({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`relative h-[540px] w-[262px] shrink-0 rounded-[42px] bg-[#0c1a14] p-[6px] shadow-[0_40px_70px_-30px_rgb(12_26_20/0.55),0_0_0_1px_rgb(12_26_20/0.9)] ${className}`}
    >
      <div className="app relative h-full w-full overflow-hidden rounded-[36px]">
        <div className="absolute left-1/2 top-2 z-10 h-[18px] w-[70px] -translate-x-1/2 rounded-full bg-[#0c1a14]" />
        <div className="h-full pt-9">{children}</div>
      </div>
    </div>
  );
}

export function Ring({ value, size = 120, stroke = 11 }: { value: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const svgRef = useRef<SVGSVGElement>(null);
  const progressRef = useRef<SVGCircleElement>(null);
  const inView = useInView(svgRef, { once: true, amount: 0.6 });
  const reduce = useReducedMotion() ?? false;
  const offset = c * (1 - value / 100);

  useEffect(() => {
    if (!inView || reduce || !progressRef.current) return;
    const controls = animate(progressRef.current, { strokeDashoffset: [c, offset] }, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [c, inView, offset, reduce]);

  return (
    <svg ref={svgRef} width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`FinScore ${value} out of 100`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--a-soft)" strokeWidth={stroke} />
      <circle
        ref={progressRef}
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--a-acc)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${c} ${c}`}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x="50%"
        y="50%"
        dominantBaseline="central"
        textAnchor="middle"
        fontSize={size * 0.34}
        fontWeight="650"
        fill="var(--a-ink)"
        style={{ fontVariantNumeric: "tabular-nums", letterSpacing: "-0.03em" }}
      >
        {value}
      </text>
    </svg>
  );
}

/** Home screen: Confirm advances the streak and score. */
export function HomeScreen() {
  const [done, setDone] = useState(false);
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-4">
      <div className="flex items-center justify-between text-[11px] text-[var(--a-dim)]">
        <span>Mon, 6 Oct</span>
        <span className="font-semibold text-[var(--a-ink)]">FinStreak</span>
      </div>
      <p className="text-[17px] font-semibold tracking-tight">Good morning, Thiru</p>

      <div className="flex items-center gap-4 rounded-2xl bg-[var(--a-soft)] p-3.5">
        <Ring value={done ? 75 : 74} size={92} stroke={9} />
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
            {done ? 19 : 18} days
          </p>
        </div>
        <div className="mt-2.5 grid grid-cols-7 gap-1.5">
          {days.map((d, i) => (
            <span
              key={i}
              className={`grid h-6 place-items-center rounded-md text-[10px] font-semibold ${
                i < 6 || done ? "bg-[var(--a-acc)] text-white" : "bg-[var(--a-soft)] text-[var(--a-dim)]"
              }`}
            >
              {d}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-[var(--a-dim)]">{done ? "Streak alive. See you tomorrow." : "Keep it going!"}</p>
      </div>

      <div className="mt-auto">
        <p className="mb-1.5 text-[11px] font-medium text-[var(--a-dim)]">Today&apos;s Reconciliation</p>
        <button
          type="button"
          onClick={() => setDone((d) => !d)}
          aria-pressed={done}
          className="flex w-full items-center justify-between rounded-xl bg-[var(--a-acc)] px-3.5 py-3 text-left text-[12.5px] font-semibold text-white transition active:scale-[0.98]"
        >
          {done ? (
            <span className="flex items-center gap-2"><Check size={16} weight="bold" aria-hidden /> Confirmed for today</span>
          ) : (
            <>
              <span>Confirm ₹2,340 in · 3 txns</span>
              <ArrowRight size={16} weight="bold" aria-hidden />
            </>
          )}
        </button>
        <p className="mt-2.5 text-[11px] leading-snug text-[var(--a-dim)]">
          Your savings rate is up 12% this month. You&apos;re on track for your Emergency Fund goal.
        </p>
      </div>
    </div>
  );
}

const txns = [
  { who: "Swiggy payout", amt: "1,240" },
  { who: "Urban Company", amt: "700" },
  { who: "UPI from Meera", amt: "400" },
];

export function ReconcileScreen() {
  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-4">
      <p className="text-[17px] font-semibold tracking-tight">Today&apos;s Reconciliation</p>
      <p className="-mt-1.5 text-[11px] text-[var(--a-dim)]">Confirm what came in today. Takes two minutes.</p>
      <ul className="mt-1 space-y-2">
        {txns.map((t) => (
          <li key={t.who} className="flex items-center justify-between rounded-xl border border-[var(--a-rule)] px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--a-acc)] text-white">
                <Check size={14} weight="bold" aria-hidden />
              </span>
              <span className="text-[12.5px] font-medium">{t.who}</span>
            </div>
            <span className="text-[12.5px] font-semibold tnum">+₹{t.amt}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto rounded-xl bg-[var(--a-soft)] p-3.5">
        <p className="text-[11px] text-[var(--a-dim)]">Total in</p>
        <p className="text-[22px] font-semibold tracking-tight tnum">₹2,340</p>
        <p className="mt-1 text-[11px] text-[var(--a-dim)]">3 txns, read from SMS and UPI.</p>
      </div>
    </div>
  );
}

export function OtpScreen() {
  return (
    <div className="flex h-full flex-col gap-3 px-4 pb-4">
      <div className="mt-6 grid h-10 w-10 place-items-center rounded-xl bg-[var(--a-acc)] text-[18px] font-bold text-white">F</div>
      <p className="mt-2 text-[19px] font-semibold leading-tight tracking-tight">Enter your number</p>
      <p className="text-[11.5px] text-[var(--a-dim)]">We&apos;ll text you a code. No lengthy forms.</p>
      <div className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--a-rule)] px-3 py-2.5 text-[13px]">
        <span className="font-medium">+91</span>
        <span className="tnum">98765 43210</span>
      </div>
      <p className="mt-2 text-[11px] font-medium text-[var(--a-dim)]">OTP</p>
      <div className="grid grid-cols-4 gap-2">
        {["4", "8", "2", "1"].map((d, i) => (
          <span key={i} className="grid h-11 place-items-center rounded-xl bg-[var(--a-soft)] text-[17px] font-semibold tnum">{d}</span>
        ))}
      </div>
      <div className="mt-auto rounded-xl bg-[var(--a-acc)] py-3 text-center text-[13px] font-semibold text-white">Verify</div>
    </div>
  );
}

const cats = ["Income Stability", "Savings Discipline", "Expense Discipline", "Budget Discipline"];

export function ScoreScreen() {
  return (
    <div className="flex h-full flex-col items-center gap-3 px-4 pb-4">
      <p className="self-start text-[17px] font-semibold tracking-tight">Your FinScore</p>
      <div className="mt-1"><Ring value={74} size={130} stroke={11} /></div>
      <p className="text-[11px] text-[var(--a-dim)]">out of 100</p>
      <ul className="mt-1 w-full space-y-1.5">
        {cats.map((c) => (
          <li key={c} className="flex items-center justify-between rounded-lg bg-[var(--a-soft)] px-3 py-2 text-[12px] font-medium">
            {c}
            <ArrowRight size={13} aria-hidden className="text-[var(--a-dim)]" />
          </li>
        ))}
      </ul>
      <p className="mt-auto text-[11px] text-[var(--a-dim)]">6 more categories in FinStreak+</p>
    </div>
  );
}
