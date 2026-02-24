"use client";

import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Clock, CheckCircle, XCircle, SkipForward } from "lucide-react";

interface ReviewProgressProps {
  currentIndex: number;
  totalCards: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  elapsedSeconds: number;
  className?: string;
}

/**
 * Shows real-time progress during a review session:
 * progress bar, card counter, accuracy stats, elapsed time.
 */
export function ReviewProgress({
  currentIndex,
  totalCards,
  correctCount,
  incorrectCount,
  skippedCount,
  elapsedSeconds,
  className,
}: ReviewProgressProps) {
  const progress = totalCards > 0 ? (currentIndex / totalCards) * 100 : 0;
  const reviewed = correctCount + incorrectCount + skippedCount;
  const accuracy =
    reviewed > 0
      ? Math.round((correctCount / (correctCount + incorrectCount)) * 100)
      : 0;

  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  const timeStr = `${minutes}:${seconds.toString().padStart(2, "0")}`;

  return (
    <div className={cn("space-y-3", className)}>
      {/* Progress bar with card counter */}
      <div className="flex items-center gap-3">
        <Progress value={progress} className="h-2 flex-1" />
        <span className="min-w-[4rem] text-right text-sm font-medium text-muted-foreground">
          {currentIndex}/{totalCards}
        </span>
      </div>

      {/* Stats row */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="success" className="gap-1">
          <CheckCircle className="h-3 w-3" />
          {correctCount}
        </Badge>
        <Badge variant="destructive" className="gap-1">
          <XCircle className="h-3 w-3" />
          {incorrectCount}
        </Badge>
        {skippedCount > 0 && (
          <Badge variant="secondary" className="gap-1">
            <SkipForward className="h-3 w-3" />
            {skippedCount}
          </Badge>
        )}

        <div className="ml-auto flex items-center gap-3 text-sm text-muted-foreground">
          {reviewed > 0 && (
            <span className="font-medium">
              {accuracy}% accuracy
            </span>
          )}
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {timeStr}
          </span>
        </div>
      </div>
    </div>
  );
}
