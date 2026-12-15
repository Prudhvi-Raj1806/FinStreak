"use client";

import { Moon, Sun } from "@phosphor-icons/react";

const KEY = "finstreak-theme";

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => unknown;
};

function currentTheme(): "light" | "dark" {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Switches between light and dark, and remembers the choice. Both icons are rendered; CSS shows the right one. */
export function ThemeToggle() {
  function toggle() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
    };

    // Cross-fade the whole page between the two palettes where the browser supports it.
    const doc = document as ViewTransitionDocument;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (doc.startViewTransition && !reduceMotion) {
      doc.startViewTransition(apply);
    } else {
      apply();
    }

    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Storage can be blocked. The theme still changes for this visit.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between light and dark mode"
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-rule text-ink transition-colors hover:border-ink"
    >
      <Sun size={18} weight="bold" aria-hidden className="only-dark" />
      <Moon size={18} weight="bold" aria-hidden className="only-light" />
    </button>
  );
}
