"use client";

import { cn } from "@/lib/utils";
import { Flame } from "lucide-react";

interface StreakCounterProps {
  currentStreak: number;
  longestStreak: number;
  className?: string;
}

/**
 * Current study streak display with fire animation.
 */
export function StreakCounter({
  currentStreak,
  longestStreak,
  className,
}: StreakCounterProps) {
  const isHot = currentStreak >= 7;
  const isBurning = currentStreak >= 30;

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          "relative flex h-14 w-14 items-center justify-center rounded-full",
          isBurning
            ? "bg-orange-100 dark:bg-orange-950"
            : isHot
              ? "bg-yellow-100 dark:bg-yellow-950"
              : "bg-muted",
        )}
      >
        <Flame
          className={cn(
            "h-7 w-7",
            isBurning
              ? "text-orange-500"
              : isHot
                ? "text-yellow-500"
                : "text-muted-foreground",
            currentStreak > 0 && "animate-pulse",
          )}
        />
      </div>
      <div>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold">{currentStreak}</span>
          <span className="text-sm text-muted-foreground">
            day{currentStreak !== 1 ? "s" : ""}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Best: {longestStreak} day{longestStreak !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  );
}
