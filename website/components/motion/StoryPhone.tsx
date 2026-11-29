"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion, type MotionValue } from "motion/react";
import { Phone } from "@/components/Phone";
import { HeroScreen, ReconcileStory, ScoreStory, SignupScreen } from "./StoryScreens";

export type PhoneStep = "hero" | "signup" | "reconcile" | "score";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function ScreenFor({ step }: { step: PhoneStep }): ReactNode {
  switch (step) {
    case "hero":
      return <HeroScreen />;
    case "signup":
      return <SignupScreen />;
    case "reconcile":
      return <ReconcileStory />;
    case "score":
      return <ScoreStory />;
  }
}

/**
 * The hero object. One device frame whose screen swaps state as the page scrolls.
 * `scale` is driven by a scroll motion value from the parent stage.
 */
export function StoryPhone({
  step,
  scale,
  tilt = false,
  className = "",
}: {
  step: PhoneStep;
  scale?: MotionValue<number>;
  tilt?: boolean;
  className?: string;
}) {
  return (
    <motion.div
      style={{ scale }}
      className={className}
      initial={tilt ? { rotate: 8, y: 60 } : false}
      animate={{ rotate: 0, y: 0 }}
      transition={{ duration: 1.1, ease: EASE }}
    >
      <Phone>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            className="h-full"
            initial={{ y: 28, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -28, scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.55, ease: EASE }}
          >
            <ScreenFor step={step} />
          </motion.div>
        </AnimatePresence>
      </Phone>
    </motion.div>
  );
}
