"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { AnkiRating } from "@/types/review";

interface RatingButtonsProps {
  /** Interval preview strings, e.g. { again: "1m", hard: "10m", good: "1d", easy: "4d" } */
  intervals: Record<AnkiRating, string>;
  /** Called when user selects a rating */
  onRate: (rating: AnkiRating) => void;
  /** Disable all buttons (e.g. while API call in-flight) */
  disabled?: boolean;
  className?: string;
}

const RATING_CONFIG: Array<{
  rating: AnkiRating;
  label: string;
  shortcut: string;
  color: string;
  hoverColor: string;
}> = [
  {
    rating: "again",
    label: "Again",
    shortcut: "1",
    color: "bg-red-500/10 text-red-600 border-red-200 dark:border-red-800",
    hoverColor: "hover:bg-red-500/20",
  },
  {
    rating: "hard",
    label: "Hard",
    shortcut: "2",
    color: "bg-orange-500/10 text-orange-600 border-orange-200 dark:border-orange-800",
    hoverColor: "hover:bg-orange-500/20",
  },
  {
    rating: "good",
    label: "Good",
    shortcut: "3",
    color: "bg-green-500/10 text-green-600 border-green-200 dark:border-green-800",
    hoverColor: "hover:bg-green-500/20",
  },
  {
    rating: "easy",
    label: "Easy",
    shortcut: "4",
    color: "bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-800",
    hoverColor: "hover:bg-blue-500/20",
  },
];

/**
 * Anki-style rating buttons: Again / Hard / Good / Easy.
 * Each button shows the next review interval below the label.
 */
export function RatingButtons({
  intervals,
  onRate,
  disabled = false,
  className,
}: RatingButtonsProps) {
  return (
    <div className={cn("grid grid-cols-4 gap-2", className)}>
      {RATING_CONFIG.map(({ rating, label, shortcut, color, hoverColor }) => (
        <Button
          key={rating}
          variant="outline"
          onClick={() => onRate(rating)}
          disabled={disabled}
          className={cn(
            "flex h-auto flex-col gap-0.5 rounded-xl border px-3 py-3 text-center transition-all",
            color,
            hoverColor,
            disabled && "opacity-50 cursor-not-allowed"
          )}
        >
          <span className="text-sm font-semibold">{label}</span>
          <span className="text-xs opacity-70">{intervals[rating]}</span>
          <kbd className="mt-1 hidden text-[10px] opacity-40 sm:inline-block">
            {shortcut}
          </kbd>
        </Button>
      ))}
    </div>
  );
}
