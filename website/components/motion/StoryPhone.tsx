"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, type MotionValue, useReducedMotion } from "motion/react";
import { Phone } from "@/components/Phone";
import { HeroScreen, ReconcileStory, ScoreStory, SignupScreen } from "./StoryScreens";

export type PhoneStep = "hero" | "signup" | "reconcile" | "score";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function ScreenFor({ step, play }: { step: PhoneStep; play: boolean }): ReactNode {
  switch (step) {
    case "hero":
      return <HeroScreen play={play} />;
    case "signup":
      return <SignupScreen play={play} />;
    case "reconcile":
      return <ReconcileStory play={play} />;
    case "score":
      return <ScoreStory play={play} />;
  }
}

/** A stable device frame. Its screen makes one short, directional push when the product step changes. */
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
  const reduce = useReducedMotion() ?? false;
  const [seenSteps, setSeenSteps] = useState<PhoneStep[]>([]);
  const play = !seenSteps.includes(step);

  useEffect(() => {
    setSeenSteps((seen) => (seen.includes(step) ? seen : [...seen, step]));
  }, [step]);

  const screenVariants = {
    enter: { opacity: reduce ? 1 : 0.96, x: reduce ? 0 : 8 },
    center: { opacity: 1, x: 0 },
    exit: { opacity: reduce ? 1 : 0.96, x: reduce ? 0 : -8 },
  };

  return (
    <motion.div
      style={{ scale }}
      className={className}
      initial={tilt && !reduce ? { rotate: 3, y: 12 } : false}
      animate={{ rotate: 0, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.38, ease: EASE }}
    >
      <Phone>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            className="h-full"
            variants={screenVariants}
            initial={reduce ? false : "enter"}
            animate="center"
            exit="exit"
            transition={{ duration: reduce ? 0 : 0.24, ease: EASE }}
          >
            <ScreenFor step={step} play={play && !reduce} />
          </motion.div>
        </AnimatePresence>
      </Phone>
    </motion.div>
  );
}
