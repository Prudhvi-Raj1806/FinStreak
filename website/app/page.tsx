import { Suspense } from "react";
import Link from "next/link";
import { DASHBOARD_URL, Logo, SiteFooter } from "@/components/site-chrome";
import { ThemeToggle } from "@/components/ThemeToggle";
import { HabitStage } from "@/components/motion/HabitStage";
import { StepStage } from "@/components/motion/StepStage";
import { Problem } from "@/components/motion/Problem";
import { FinScoreScene } from "@/components/motion/FinScoreScene";
import { StreakScene } from "@/components/motion/StreakScene";
import { SavingsScene } from "@/components/motion/SavingsScene";
import { Closing } from "@/components/motion/Closing";

function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="FinStreak home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1.5 text-sm font-medium text-ink sm:gap-5">
          <a href="#how" className="hidden hover:text-accent-text sm:inline">How it works</a>
          <a href="#pricing" className="hidden hover:text-accent-text sm:inline">Pricing</a>
          <a href={DASHBOARD_URL} className="inline-flex min-h-11 shrink-0 items-center px-2 hover:text-accent-text">Sign in</a>
          <ThemeToggle />
          <a href="#download" className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-accent px-3 text-on-accent transition-colors hover:brightness-110 sm:px-4">
            <span className="sm:hidden">Join waitlist</span>
            <span className="hidden sm:inline">Join the Waitlist</span>
          </a>
        </nav>
      </div>
    </header>
  );
}

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <HabitStage />
        <Problem />
        <StepStage />
        {/* Remotion's player reads Date.now() while rendering, and Cache
            Components refuses to prerender a client component that does, so the
            reel sits behind a boundary with a deterministic fallback. */}
        <Suspense fallback={<div aria-hidden className="h-[420px]" />}>
          <SavingsScene />
        </Suspense>
        <FinScoreScene />
        <StreakScene />
        <Closing />
      </main>
      <SiteFooter />
    </>
  );
}
