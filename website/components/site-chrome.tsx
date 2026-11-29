import Image from "next/image";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

export const DASHBOARD_URL = "https://dashboard.finstreak.app";

/** Logo in both themes: dark text on light, white text on dark. CSS shows the one that matches. */
export function Logo({ width = 170, height = 30 }: { width?: number; height?: number }) {
  return (
    <>
      <Image
        src="/brand/finstreak-lockup.svg"
        alt="FinStreak"
        width={width}
        height={height}
        priority
        unoptimized
        className="only-light"
      />
      <Image
        src="/brand/finstreak-lockup-light.svg"
        alt="FinStreak"
        width={width}
        height={height}
        priority
        unoptimized
        className="only-dark"
      />
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-rule bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" aria-label="FinStreak home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium text-ink sm:gap-6">
          <a href="/#how" className="hidden hover:text-accent-text sm:inline">How it works</a>
          <a href="/#pricing" className="hidden hover:text-accent-text sm:inline">Pricing</a>
          <ThemeToggle />
          <a
            href={DASHBOARD_URL}
            className="rounded-full bg-accent px-4 py-2 text-on-accent transition-colors hover:brightness-110"
          >
            Sign in
          </a>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  return (
    <footer className="border-t border-rule bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-sm text-dim sm:flex-row sm:items-center sm:justify-between">
        <p>© FinStreak. All rights reserved.</p>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
          <Link href="/account-deletion" className="hover:text-ink">Delete account</Link>
          {supportEmail ? (
            <a href={`mailto:${supportEmail}`} className="hover:text-ink">Support</a>
          ) : null}
        </nav>
      </div>
    </footer>
  );
}
