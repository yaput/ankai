import type { AnkiRating } from "@/types/review";
import { MAX_INTERVAL_DAYS } from "@/lib/constants";

/**
 * Client-safe interval preview calculation.
 *
 * Mirrors the logic in scheduling-engine.ts `calculateScheduleFromRating`
 * but without Prisma imports, suitable for client-side rendering.
 */
export function computeIntervalPreviews(card: {
  state: string | null;
  easeFactor: number;
  intervalDays: number;
  reviewCount: number;
}): Record<AnkiRating, string> {
  const state = card.state ?? "NEW";
  const ease = card.easeFactor;
  const interval = card.intervalDays;
  const isLearning = state === "NEW" || state === "LEARNING";

  if (isLearning) {
    return {
      again: "1m",
      hard: "10m",
      good: "1d",
      easy: "4d",
    };
  }

  // Review / Mastered cards
  const base = Math.max(interval, 1);
  const hardDays = clamp(Math.round(base * 1.2), 1, MAX_INTERVAL_DAYS);
  const goodDays = clamp(Math.round(base * ease), 1, MAX_INTERVAL_DAYS);
  const easyDays = clamp(
    Math.round(base * Math.min(ease + 0.15, 3.5) * 1.3),
    1,
    MAX_INTERVAL_DAYS
  );

  return {
    again: "1d",
    hard: formatInterval(hardDays),
    good: formatInterval(goodDays),
    easy: formatInterval(easyDays),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function formatInterval(days: number): string {
  if (days < 1) {
    const mins = Math.max(1, Math.round(days * 1440));
    return `${mins}m`;
  }
  if (days < 30) {
    return `${Math.round(days)}d`;
  }
  const months = Math.round(days / 30);
  return months > 12 ? `${Math.round(days / 365)}y` : `${months}mo`;
}
