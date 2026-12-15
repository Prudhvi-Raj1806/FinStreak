"use client";

import { useSyncExternalStore } from "react";
import { Player } from "@remotion/player";
import { SavingsComposition } from "@/components/reel/SavingsComposition";

const DURATION_FRAMES = 180;
const FPS = 30;
const QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const readReducedMotion = () => window.matchMedia(QUERY).matches;
const noReducedMotionOnServer = () => false;

/** Live Remotion reel, played in the page. Reduced motion shows the finished split and holds still. */
export function SavingsScene() {
  const reduced = useSyncExternalStore(subscribeReducedMotion, readReducedMotion, noReducedMotionOnServer);

  return (
    <section id="savings" className="mx-auto grid max-w-6xl items-center gap-16 px-6 py-32 md:grid-cols-2 md:px-8">
      <h2 className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-5xl">
        Set the savings first. Spend the rest.
      </h2>
      <div className="rounded-[var(--r)] border border-rule bg-surface p-4 md:p-6">
        <Player
          component={SavingsComposition}
          durationInFrames={DURATION_FRAMES}
          compositionWidth={960}
          compositionHeight={540}
          fps={FPS}
          style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: "var(--r)" }}
          autoPlay={!reduced}
          loop={!reduced}
          controls={false}
          clickToPlay={false}
          initialFrame={reduced ? 150 : 0}
        />
      </div>
    </section>
  );
}
