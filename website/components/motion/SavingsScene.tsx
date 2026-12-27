"use client";

import { useRef } from "react";
import { Player } from "@remotion/player";
import { motion, useInView, useReducedMotion } from "motion/react";
import { SavingsComposition } from "@/components/reel/SavingsComposition";

const DURATION_FRAMES = 180;
const FPS = 30;

/** The savings illustration plays once when it enters view. Reduced motion shows its settled split. */
export function SavingsScene() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const reduced = useReducedMotion() ?? false;

  return (
    <motion.section
      ref={ref}
      id="savings"
      className="mx-auto grid max-w-6xl items-center gap-16 px-6 py-32 md:grid-cols-2 md:px-8"
      initial={reduced ? false : { opacity: 0.97, y: 7 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: reduced ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] }}
    >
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
          autoPlay={!reduced && inView}
          loop={false}
          controls={false}
          clickToPlay={false}
          initialFrame={reduced ? 150 : 0}
        />
      </div>
    </motion.section>
  );
}
