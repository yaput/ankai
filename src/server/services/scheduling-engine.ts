import type { CardState } from "@prisma/client";
import type { SchedulingInput, SchedulingOutput } from "@/types/scheduling";
import {
  SCHEDULING_WEIGHTS,
  SPEED_THRESHOLDS,
  INTERVAL_BRACKETS,
  MAX_INTERVAL_DAYS,
  MASTERY_MIN_REVIEWS,
  MASTERY_MIN_SCORE,
} from "@/lib/constants";
import { addDays, clamp } from "@/lib/utils";

/**
 * Dynamic Scheduling Engine — replaces SM-2 self-rating with
 * multi-dimensional LLM evaluation.
 *
 * Scoring dimensions:
 * - Reading accuracy (30%): How well the user typed the hiragana reading
 * - Meaning accuracy (30%): How well the user provided the English meaning
 * - Production quality (25%): How well the user used the word in a sentence
 * - Speed (15%): Response time normalized to a 0-100 score
 *
 * The composite score determines interval multiplier and state transitions.
 */
export function calculateSchedule(input: SchedulingInput): SchedulingOutput {
  const {
    currentState,
    currentEaseFactor,
    currentIntervalDays,
    reviewCount,
    readingScore,
    meaningScore,
    productionScore,
    responseTimeMs,
  } = input;

  // ── Step 1: Calculate speed score ────────────────────────────────────────
  const speedScore = calculateSpeedScore(responseTimeMs);

  // ── Step 2: Calculate composite mastery score ────────────────────────────
  const hasProduction = productionScore > 0;
  const compositeScore = hasProduction
    ? readingScore * SCHEDULING_WEIGHTS.reading +
      meaningScore * SCHEDULING_WEIGHTS.meaning +
      productionScore * SCHEDULING_WEIGHTS.production +
      speedScore * SCHEDULING_WEIGHTS.speed
    : readingScore * 0.4 + meaningScore * 0.4 + speedScore * 0.2;

  const roundedScore = Math.round(clamp(compositeScore, 0, 100));

  // ── Step 3: Determine interval multiplier ────────────────────────────────
  const bracket = INTERVAL_BRACKETS.find((b) => roundedScore >= b.minScore);
  const multiplier = bracket?.multiplier ?? 0;

  // ── Step 4: Calculate new interval ───────────────────────────────────────
  const baseInterval = Math.max(currentIntervalDays, 1);
  const rawInterval =
    multiplier === 0 ? 1 : Math.round(baseInterval * multiplier);
  const newInterval = clamp(rawInterval, 1, MAX_INTERVAL_DAYS);

  // ── Step 5: Determine new state ──────────────────────────────────────────
  const newState = determineState(
    currentState,
    roundedScore,
    reviewCount + 1
  );

  // ── Step 6: Adjust ease factor ───────────────────────────────────────────
  // Ease factor drifts based on performance relative to a "par" score of 60
  const easeDelta = (roundedScore - 60) * 0.01;
  const newEaseFactor = clamp(currentEaseFactor + easeDelta, 1.3, 3.5);

  return {
    newState,
    newInterval,
    newEaseFactor,
    nextReviewAt: addDays(new Date(), newInterval),
    masteryScore: roundedScore,
  };
}

/**
 * Calculate a 0-100 speed score from response time in milliseconds.
 */
function calculateSpeedScore(responseTimeMs: number): number {
  if (responseTimeMs < SPEED_THRESHOLDS.excellent) return 100;
  if (responseTimeMs < SPEED_THRESHOLDS.good) return 75;
  if (responseTimeMs < SPEED_THRESHOLDS.slow) return 50;
  return 25;
}

/**
 * Determine the new card state based on score and review count.
 *
 * State machine:
 * - NEW → LEARNING (always on first review)
 * - LEARNING → REVIEW (score ≥ 50)
 * - LEARNING → LEARNING (score < 50)
 * - REVIEW → MASTERED (score ≥ 90 AND reviewCount ≥ 3)
 * - REVIEW → REVIEW (score ≥ 50)
 * - REVIEW → LEARNING (score < 30, hard reset)
 * - MASTERED → REVIEW (score < 70, demotion)
 * - MASTERED → MASTERED (score ≥ 70)
 */
function determineState(
  currentState: CardState,
  score: number,
  newReviewCount: number
): CardState {
  switch (currentState) {
    case "NEW":
      return "LEARNING";

    case "LEARNING":
      if (score >= 50) return "REVIEW";
      return "LEARNING";

    case "REVIEW":
      if (
        score >= MASTERY_MIN_SCORE &&
        newReviewCount >= MASTERY_MIN_REVIEWS
      ) {
        return "MASTERED";
      }
      if (score < 30) return "LEARNING";
      return "REVIEW";

    case "MASTERED":
      if (score < 70) return "REVIEW";
      return "MASTERED";

    default:
      return "LEARNING";
  }
}

/**
 * Anki-style scheduling from a discrete rating (Again / Hard / Good / Easy).
 *
 * Implements SM-2 variant:
 * - Again: Reset to LEARNING, interval = 1 minute (re-show soon) or 1 day
 * - Hard:  interval × 1.2, ease −0.15 (min 1.3)
 * - Good:  interval × ease
 * - Easy:  interval × ease × 1.3, ease +0.15
 *
 * For NEW/LEARNING cards, fixed learning steps apply:
 * - Again → 1 min (represented as fractional day)
 * - Hard  → 10 min
 * - Good  → 1 day (graduate to REVIEW)
 * - Easy  → 4 days (graduate to REVIEW)
 */
export function calculateScheduleFromRating(input: {
  rating: "again" | "hard" | "good" | "easy";
  currentState: CardState;
  currentEaseFactor: number;
  currentIntervalDays: number;
  reviewCount: number;
}): SchedulingOutput {
  const { rating, currentState, currentEaseFactor, currentIntervalDays, reviewCount } = input;
  const newReviewCount = reviewCount + 1;

  let newInterval: number;
  let newEaseFactor = currentEaseFactor;
  let newState: CardState;

  const isLearning = currentState === "NEW" || currentState === "LEARNING";

  if (isLearning) {
    // ── Learning steps ────────────────────────────────────────────────────
    switch (rating) {
      case "again":
        newInterval = 1 / 1440; // 1 minute as fraction of a day
        newState = "LEARNING";
        newEaseFactor = Math.max(currentEaseFactor - 0.2, 1.3);
        break;
      case "hard":
        newInterval = 10 / 1440; // 10 minutes
        newState = "LEARNING";
        newEaseFactor = Math.max(currentEaseFactor - 0.15, 1.3);
        break;
      case "good":
        newInterval = 1; // 1 day — graduate to REVIEW
        newState = "REVIEW";
        break;
      case "easy":
        newInterval = 4; // 4 days — graduate to REVIEW
        newState = "REVIEW";
        newEaseFactor = Math.min(currentEaseFactor + 0.15, 3.5);
        break;
    }
  } else {
    // ── Review / Mastered cards ───────────────────────────────────────────
    const baseInterval = Math.max(currentIntervalDays, 1);

    switch (rating) {
      case "again":
        // Lapse — reset to LEARNING
        newInterval = 1; // 1 day
        newState = "LEARNING";
        newEaseFactor = Math.max(currentEaseFactor - 0.2, 1.3);
        break;
      case "hard":
        newInterval = clamp(
          Math.round(baseInterval * 1.2),
          1,
          MAX_INTERVAL_DAYS
        );
        newState = currentState;
        newEaseFactor = Math.max(currentEaseFactor - 0.15, 1.3);
        break;
      case "good":
        newInterval = clamp(
          Math.round(baseInterval * newEaseFactor),
          1,
          MAX_INTERVAL_DAYS
        );
        newState =
          newReviewCount >= MASTERY_MIN_REVIEWS && currentState === "REVIEW"
            ? "MASTERED"
            : currentState;
        break;
      case "easy":
        newInterval = clamp(
          Math.round(baseInterval * newEaseFactor * 1.3),
          1,
          MAX_INTERVAL_DAYS
        );
        newEaseFactor = Math.min(currentEaseFactor + 0.15, 3.5);
        newState =
          newReviewCount >= MASTERY_MIN_REVIEWS
            ? "MASTERED"
            : currentState === "MASTERED"
              ? "MASTERED"
              : "REVIEW";
        break;
    }
  }

  // Convert fractional-day intervals (learning steps) to proper nextReviewAt
  const nextReviewAt =
    newInterval < 1
      ? new Date(Date.now() + newInterval * 86400000)
      : addDays(new Date(), newInterval);

  // Mastery score approximation from rating
  const masteryMap = { again: 10, hard: 40, good: 70, easy: 95 } as const;

  return {
    newState,
    newInterval: Math.max(newInterval, 1 / 1440), // floor at 1 min
    newEaseFactor,
    nextReviewAt,
    masteryScore: masteryMap[rating],
  };
}

/**
 * Calculate the next review interval preview for each rating.
 * Used by the UI to show "Again: 1m, Hard: 10m, Good: 1d, Easy: 4d".
 */
export function previewIntervals(input: {
  currentState: CardState;
  currentEaseFactor: number;
  currentIntervalDays: number;
  reviewCount: number;
}): Record<"again" | "hard" | "good" | "easy", string> {
  const ratings = ["again", "hard", "good", "easy"] as const;
  const result = {} as Record<"again" | "hard" | "good" | "easy", string>;

  for (const rating of ratings) {
    const schedule = calculateScheduleFromRating({ ...input, rating });
    result[rating] = formatInterval(schedule.newInterval);
  }

  return result;
}

/**
 * Format a day-based interval to a human-readable string.
 */
function formatInterval(days: number): string {
  if (days < 1 / 24) {
    // Less than 1 hour → show minutes
    const mins = Math.max(1, Math.round(days * 1440));
    return `${mins}m`;
  }
  if (days < 1) {
    const hours = Math.round(days * 24);
    return `${hours}h`;
  }
  if (days < 30) {
    return `${Math.round(days)}d`;
  }
  const months = Math.round(days / 30);
  return `${months}mo`;
}

/**
 * Adjust a card's interval based on conversation performance.
 * Called when a word is used (or failed) in conversation.
 */
export function adjustIntervalFromConversation(
  currentIntervalDays: number,
  usedCorrectly: boolean
): number {
  if (usedCorrectly) {
    // Successful production in conversation → boost interval by 20%
    return clamp(
      Math.round(currentIntervalDays * 1.2),
      1,
      MAX_INTERVAL_DAYS
    );
  }
  // Failed to produce → cut interval by 40%
  return clamp(Math.round(currentIntervalDays * 0.6), 1, MAX_INTERVAL_DAYS);
}
