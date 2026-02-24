"use client";

import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Loader2, CheckCircle, XCircle } from "lucide-react";

type ImportPhase =
  | "uploading"
  | "parsing"
  | "importing-cards"
  | "uploading-media"
  | "complete"
  | "error";

interface ImportProgressProps {
  phase: ImportPhase;
  progress: number; // 0-100
  currentStep?: string;
  error?: string;
  className?: string;
}

const phaseLabels: Record<ImportPhase, string> = {
  uploading: "Uploading file...",
  parsing: "Parsing .apkg file...",
  "importing-cards": "Importing cards...",
  "uploading-media": "Uploading media files...",
  complete: "Import complete!",
  error: "Import failed",
};

const phaseOrder: ImportPhase[] = [
  "uploading",
  "parsing",
  "importing-cards",
  "uploading-media",
  "complete",
];

/**
 * Multi-phase import progress indicator.
 * Shows current phase, progress bar, and step details.
 */
export function ImportProgress({
  phase,
  progress,
  currentStep,
  error,
  className,
}: ImportProgressProps) {
  const isError = phase === "error";
  const isComplete = phase === "complete";

  return (
    <div className={cn("space-y-4", className)}>
      {/* Phase progress */}
      <div className="flex items-center gap-3">
        {isError ? (
          <XCircle className="h-5 w-5 text-destructive" />
        ) : isComplete ? (
          <CheckCircle className="h-5 w-5 text-green-500" />
        ) : (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        )}
        <span
          className={cn(
            "text-sm font-medium",
            isError && "text-destructive",
            isComplete && "text-green-600 dark:text-green-400",
          )}
        >
          {phaseLabels[phase]}
        </span>
      </div>

      {/* Progress bar */}
      {!isError && (
        <Progress value={progress} className="h-2" />
      )}

      {/* Step details */}
      {currentStep && !isError && !isComplete && (
        <p className="text-xs text-muted-foreground">{currentStep}</p>
      )}

      {/* Phase steps indicator */}
      <div className="flex items-center gap-2">
        {phaseOrder.map((p) => {
          const currentIdx = phaseOrder.indexOf(phase);
          const stepIdx = phaseOrder.indexOf(p);
          const isDone = stepIdx < currentIdx || isComplete;
          const isCurrent = p === phase && !isComplete;

          return (
            <div key={p} className="flex items-center gap-2">
              <div
                className={cn(
                  "h-2 w-2 rounded-full",
                  isDone && "bg-green-500",
                  isCurrent && "animate-pulse bg-primary",
                  !isDone && !isCurrent && "bg-muted",
                )}
              />
              {stepIdx < phaseOrder.length - 1 && (
                <div
                  className={cn(
                    "h-0.5 w-6",
                    isDone ? "bg-green-500" : "bg-muted",
                  )}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Error details */}
      {error && (
        <div className="rounded-lg bg-destructive/10 p-3">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}
    </div>
  );
}
