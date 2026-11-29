"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

/** Respects the visitor's reduced-motion setting for every Motion animation on the site. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
