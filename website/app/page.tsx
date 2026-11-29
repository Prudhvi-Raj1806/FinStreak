import Image from "next/image";
import {
  ArrowRight,
  AppleLogo,
  GooglePlayLogo,
  Check,
  List,
} from "@phosphor-icons/react/dist/ssr";
import { Phone, HomeScreen, ReconcileScreen, Ring } from "@/components/Phone";
import { Steps } from "@/components/Steps";
import { Personas } from "@/components/Personas";
import { CountUp } from "@/components/CountUp";
import { Reveal, StreakWeek } from "@/components/Reveal";
import { Waitlist } from "@/components/Waitlist";

const links = [
  { href: "#how", label: "How it works" },
  { href: "#finscore", label: "FinScore" },
  { href: "#streak", label: "R-Streak" },
  { href: "#pricing", label: "Pricing" },
];

const problems = [
  {
    title: "Irregular income, wrong tools",
    body: "Freelancers, gig workers, and daily earners don't have fixed salaries. Every mainstream finance app assumes you do. They're designed for someone with a payslip, not for how India actually earns.",
  },
  {
    title: "Charts don't build habits",
    body: "Existing apps show you dashboards and graphs after the fact. They don't build the daily habit of financial awareness, the small daily moment that changes long-term behavior.",
  },
  {
    title: "No number for overall financial health",
    body: "Your credit score only measures borrowing. There is no single number that reflects your complete financial picture (savings, habits, goals, discipline) until FinScore.",
  },
];

const categories = [
  "Income Stability",
  "Savings Discipline",
  "Expense Discipline",
  "Budget Discipline",
  "Debt Management",
  "Emergency Fund",
  "Investment Habit",
  "Streak Consistency",
  "Financial Goals",
  "Financial Learning",
];

const streakFeatures = [
  {
    title: "Streak counter for your money",
    body: "R-Streak is your daily counter for completing the “reconciliation”: confirming today's transactions. One small action, done every day, builds financial discipline over time.",
  },
  {
    title: "No penalty for missing a day",
    body: "Life happens. FinStreak uses a no-penalty restart: miss a day and you simply start building again. The goal is the habit, not the number on the counter.",
  },
  {
    title: "Feeds directly into your FinScore",
    body: "Every day you keep your R-Streak alive adds to the “Streak Consistency” category in your score. Longer streaks raise that part of your score.",
  },
];

const freeFeatures = [
  "OTP login, no account needed",
  "Base FinScore (40 foundation points)",
  "R-Streak tracking",
  "One financial goal",
  "Manual transaction entry",
  "Daily reconciliation",
  "Basic financial insights",
];

const plusFeatures = [
  "Everything in Free",
  "Full FinScore, all 10 categories unlocked",
  "SMS & UPI auto-capture",
  "Unlimited financial goals",
  "Budget planning & alerts",
  "Investment habit tracking",
  "Advanced insights & monthly reports",
  "Priority support",
];

function Logo() {
  return (
    <a href="#top" className="flex items-center gap-2.5" aria-label="FinStreak home">
      <Image src="/art/logo.png" alt="" width={34} height={34} priority />
      <span className="text-xl font-semibold tracking-tight">FinStreak</span>
    </a>
  );
}

function ArtPanel({
  src,
  w,
  h,
  alt,
  className = "",
}: {
  src: string;
  w: number;
  h: number;
  alt: string;
  className?: string;
}) {
  return (
    <div className={`rounded-[var(--r)] border border-rule bg-white p-5 ${className}`}>
      <Image src={src} alt={alt} width={w} height={h} className="block h-auto w-full" />
    </div>
  );
}

export default function Home() {
  return (
    <div id="top">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--r)] focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-rule bg-bg/85 backdrop-blur-md">
        <nav aria-label="Primary" className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 sm:px-8">
          <Logo />
          <ul className="hidden items-center gap-9 text-[0.95rem] font-medium md:flex">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="text-dim transition-colors hover:text-ink">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <a href="#download" className="btn btn-primary !min-h-10 !px-4 !text-[0.95rem]">
              Join the Waitlist
            </a>
            <details className="relative md:hidden">
              <summary
                className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-[var(--r)] border border-rule bg-surface [&::-webkit-details-marker]:hidden"
                aria-label="Menu"
              >
                <List size={22} aria-hidden />
              </summary>
              <ul className="absolute right-0 top-12 w-56 rounded-[var(--r)] border border-rule bg-surface p-2 shadow-xl">
                {links.map((l) => (
                  <li key={l.href}>
                    <a href={l.href} className="block rounded-lg px-3 py-2.5 hover:bg-soft">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </nav>
      </header>

      <main id="main">
        {/* HERO */}
        <section className="mx-auto grid max-w-[1240px] items-center gap-14 overflow-hidden px-5 pb-20 pt-12 sm:px-8 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.15fr_1fr] lg:gap-6 lg:py-10">
          <div>
            <h1 className="text-[clamp(2.5rem,4.3vw,4rem)]">
              Your money habits,
              <br className="hidden sm:block" /> built one day at a time
            </h1>
            <p className="mt-6 max-w-[36ch] text-xl leading-snug text-dim">
              FinStreak isn&apos;t another budgeting app. FinScore and R-Streak turn small daily
              actions into lasting financial health.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#download" className="btn btn-primary">
                Join the Waitlist
                <ArrowRight size={18} weight="bold" aria-hidden />
              </a>
              <a href="#how" className="btn btn-ghost">
                See how it works
              </a>
            </div>
          </div>
          <div>
            <div className="flex justify-center gap-5 lg:justify-end">
              <Phone>
                <HomeScreen />
              </Phone>
              <Phone className="mt-16 hidden xl:block">
                <ReconcileScreen />
              </Phone>
            </div>
            <p className="mt-6 text-center text-sm text-dim lg:text-right">Sample data. Tap Confirm to try it.</p>
          </div>
        </section>

        {/* NUMBERS */}
        <section aria-label="India in numbers" className="border-y border-rule bg-soft">
          <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-5 py-20 sm:px-8 md:py-28 lg:grid-cols-[1fr_auto] lg:gap-20">
            <p className="max-w-[26ch] text-[clamp(1.9rem,3.6vw,3.1rem)] font-medium leading-[1.15] tracking-tight sm:max-w-[34ch]">
              <span className="text-accent-text"><CountUp to={80} suffix="%" /></span> of India&apos;s
              workforce earns without a fixed salary.{" "}
              <span className="text-accent-text"><CountUp to={16} suffix="%" /></span> of Indian bank
              accounts sit unused: access isn&apos;t the problem, habit is.{" "}
              <span className="text-accent-text"><CountUp to={21.6} decimals={1} suffix="B" /></span> UPI
              transactions a month mean the infrastructure is ready.
            </p>
            <ArtPanel src="/art/jar.png" w={200} h={380} alt="A glass jar collecting rupee coins, with the FinStreak mark inside" className="mx-auto w-56 lg:w-64" />
          </div>
        </section>

        {/* PROBLEM */}
        <section className="mx-auto max-w-[1240px] px-5 py-24 sm:px-8 md:py-32">
          <h2 className="max-w-[16ch] text-[clamp(2.4rem,4.8vw,4rem)]">
            Finance apps were built for people with salary slips
          </h2>
          <div className="mt-16 space-y-14 md:mt-20 md:space-y-16">
            {problems.map((p) => (
              <Reveal key={p.title}>
                <div className="grid gap-4 md:grid-cols-[1fr_1.1fr] md:gap-16">
                  <h3 className="text-2xl sm:text-3xl">{p.title}</h3>
                  <p className="max-w-[54ch] text-lg text-dim">{p.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how" className="bg-soft">
          <div className="mx-auto max-w-[1240px] px-5 py-24 sm:px-8 md:py-32">
            <h2 className="max-w-[18ch] text-[clamp(2.4rem,4.8vw,4rem)]">
              Three steps, two minutes a day
            </h2>
            <div className="mt-16 lg:mt-12">
              <Steps />
            </div>
          </div>
        </section>

        {/* FINSCORE */}
        <section id="finscore" className="mx-auto max-w-[1240px] px-5 py-24 sm:px-8 md:py-32">
          <div className="grid gap-14 lg:grid-cols-[1fr_1fr] lg:gap-20">
            <div>
              <h2 className="text-[clamp(2.4rem,4.8vw,4rem)]">One number for your whole financial health</h2>
              <p className="mt-6 max-w-[52ch] text-lg text-dim">
                FinScore is a 0-100 score measuring your overall financial health across 10 categories.
                Unlike a credit score, it looks at the complete picture, not just borrowing. The higher
                your score, the stronger your financial foundation.
              </p>
              <dl className="mt-10 grid max-w-md grid-cols-2 gap-8">
                <div>
                  <dt className="text-sm text-dim">Foundation Score</dt>
                  <dd className="mt-1 text-5xl font-semibold tracking-tight tnum">40</dd>
                  <dd className="text-sm text-dim">pts, free</dd>
                </div>
                <div>
                  <dt className="text-sm text-dim">Performance Score</dt>
                  <dd className="mt-1 text-5xl font-semibold tracking-tight tnum">60</dd>
                  <dd className="text-sm text-dim">pts, earned</dd>
                </div>
              </dl>
              <ArtPanel src="/art/chart.png" w={280} h={300} alt="Bars with an arrow rising above them" className="mt-10 w-56" />
            </div>
            <div className="rounded-[var(--r)] border border-rule bg-surface p-7 sm:p-10">
              <div
                className="flex items-center gap-6"
                style={{ ["--a-ink" as string]: "var(--ink)", ["--a-soft" as string]: "var(--soft)", ["--a-acc" as string]: "var(--accent)" }}
              >
                <Ring value={74} size={150} stroke={14} />
                <div>
                  <p className="text-sm text-dim">Your Total Score</p>
                  <p className="text-3xl font-semibold tracking-tight text-ink tnum">74 / 100</p>
                </div>
              </div>
              <ol className="mt-8 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {categories.map((c, i) => (
                  <li key={c} className="flex items-baseline gap-3">
                    <span className="w-6 text-sm font-semibold text-accent-text tnum">{i + 1}</span>
                    <span className="font-medium">{c}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* R-STREAK */}
        <section id="streak" className="bg-soft">
          <div className="mx-auto grid max-w-[1240px] gap-14 px-5 py-24 sm:px-8 md:py-32 lg:grid-cols-[1fr_1.1fr] lg:gap-24">
            <div>
              <h2 className="text-[clamp(2.4rem,4.8vw,4rem)]">One daily check-in that feeds your FinScore</h2>
              <ArtPanel src="/art/calendar.png" w={399} h={285} alt="A desk calendar with five days ticked off" className="mt-10 w-full max-w-md" />
              <div className="mt-5 rounded-[var(--r)] border border-rule bg-surface p-7 sm:p-9">
                <p className="text-6xl font-semibold tracking-tight sm:text-7xl tnum">
                  18 <span className="text-xl font-medium tracking-normal text-dim">Day R-Streak</span>
                </p>
                <div className="mt-8">
                  <StreakWeek days={["M", "T", "W", "T", "F", "S", "S"]} />
                </div>
              </div>
            </div>
            <ul className="space-y-12 lg:pt-4">
              {streakFeatures.map((f) => (
                <li key={f.title}>
                  <Reveal>
                    <h3 className="text-2xl sm:text-3xl">{f.title}</h3>
                    <p className="mt-3 max-w-[52ch] text-lg text-dim">{f.body}</p>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* PRICING */}
        <section id="pricing" className="mx-auto max-w-[1240px] px-5 py-24 sm:px-8 md:py-32">
          <div className="flex items-end justify-between gap-8">
            <h2 className="max-w-[18ch] text-[clamp(2.4rem,4.8vw,4rem)]">Start free. Go premium when you&apos;re ready.</h2>
            <Image src="/art/mascot.png" alt="" width={380} height={330} className="hidden h-auto w-64 md:block" />
          </div>
          <div className="mt-14 grid gap-5 lg:grid-cols-[5fr_7fr]">
            <div className="flex flex-col rounded-[var(--r)] border border-rule bg-surface p-8 sm:p-10">
              <h3 className="text-2xl">Free</h3>
              <p className="mt-5 flex items-baseline gap-3">
                <span className="text-6xl font-semibold tracking-tight tnum">₹0</span>
                <span className="text-dim">forever</span>
              </p>
              <p className="mt-3 text-dim">Enough to start your FinScore and R-Streak.</p>
              <ul className="mt-8 space-y-3">
                {freeFeatures.map((f) => (
                  <li key={f} className="flex gap-3">
                    <Check size={20} weight="bold" className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
              <a href="#download" className="btn btn-ghost mt-10 self-start">
                Get Started Free
              </a>
            </div>

            <div className="flex flex-col rounded-[var(--r)] bg-accent p-8 text-on-accent sm:p-10">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-2xl">FinStreak+</h3>
                <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-semibold">Premium</span>
              </div>
              <p className="mt-5 flex items-baseline gap-3">
                <span className="text-6xl font-semibold tracking-tight tnum">₹149</span>
                <span className="opacity-90">/ month</span>
              </p>
              <p className="mt-3 opacity-90">Full FinScore and automated transaction capture.</p>
              <ul className="mt-8 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {plusFeatures.map((f) => (
                  <li key={f} className="flex gap-3">
                    <Check size={20} weight="bold" className="mt-0.5 shrink-0" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
              <a href="#download" className="btn btn-white mt-10 self-start">
                Start 30-Day Free Trial
              </a>
            </div>
          </div>
        </section>

        {/* AUDIENCE */}
        <section className="mx-auto max-w-[1240px] px-5 pb-24 sm:px-8 md:pb-32">
          <h2 className="mb-12 max-w-[18ch] text-[clamp(2.4rem,4.8vw,4rem)]">Built for how India actually earns</h2>
          <Personas />
        </section>

        {/* FINAL CTA */}
        <section id="download" className="bg-accent text-on-accent">
          <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-24 sm:px-8 md:py-32 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <div>
              <h2 className="text-[clamp(2.6rem,5.4vw,4.75rem)]">Start your first R-Streak today</h2>
              <p className="mt-6 max-w-[40ch] text-xl opacity-90">
                Join the waitlist. Be the first to build your daily money habit with FinStreak.
              </p>
              <div className="mt-10">
                <Waitlist />
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <ArtPanel src="/art/wallet.png" w={230} h={290} alt="A wallet with rupee coins and the FinStreak mark" className="hidden w-60 self-start lg:mb-2 lg:block" />
              <button type="button" aria-disabled="true" className="btn justify-between border border-white/40 sm:flex-1 lg:flex-none">
                <span className="flex items-center gap-3">
                  <AppleLogo size={24} weight="fill" aria-hidden /> App Store
                </span>
                <span className="text-sm opacity-90">Coming Soon</span>
              </button>
              <button type="button" aria-disabled="true" className="btn justify-between border border-white/40 sm:flex-1 lg:flex-none">
                <span className="flex items-center gap-3">
                  <GooglePlayLogo size={24} weight="fill" aria-hidden /> Google Play
                </span>
                <span className="text-sm opacity-90">Coming Soon</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-5 py-12 sm:px-8 md:flex-row md:items-start md:justify-between">
          <div>
            <Logo />
            <p className="mt-4 text-dim">Build your daily money habit.</p>
          </div>
          <ul className="flex flex-wrap gap-x-8 gap-y-3 text-dim">
            <li><a href="#how" className="hover:text-ink">How it works</a></li>
            <li><a href="#finscore" className="hover:text-ink">FinScore</a></li>
            <li><a href="#pricing" className="hover:text-ink">Pricing</a></li>
            <li><a href="#" className="hover:text-ink">Privacy Policy</a></li>
          </ul>
        </div>
        <div className="mx-auto max-w-[1240px] px-5 pb-8 text-sm text-dim sm:px-8">
          © 2026 FinStreak. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
