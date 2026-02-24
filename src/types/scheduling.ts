import type { CardState } from "@prisma/client";

/** Input to the scheduling engine after an evaluation */
export interface SchedulingInput {
  currentState: CardState;
  currentEaseFactor: number;
  currentIntervalDays: number;
  reviewCount: number;
  readingScore: number;     // 0-100
  meaningScore: number;     // 0-100
  productionScore: number;  // 0-100 (0 if not evaluated)
  responseTimeMs: number;
}

/** Output from the scheduling engine */
export interface SchedulingOutput {
  newState: CardState;
  newInterval: number;      // days
  newEaseFactor: number;
  nextReviewAt: Date;
  masteryScore: number;     // 0-100 composite
}

/** Weights for the composite mastery score */
export interface SchedulingWeights {
  reading: number;
  meaning: number;
  production: number;
  speed: number;
}

/** Speed thresholds in milliseconds */
export interface SpeedThresholds {
  excellent: number;
  good: number;
  slow: number;
}

/** Interval multiplier brackets */
export interface IntervalBracket {
  minScore: number;
  multiplier: number;
}
