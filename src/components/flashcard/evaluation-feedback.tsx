"use client";

import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, AlertTriangle, Lightbulb } from "lucide-react";
import type { EvaluationResult } from "@/types/review";

interface EvaluationFeedbackProps {
  result: EvaluationResult;
  className?: string;
}

/**
 * Displays LLM evaluation results after a card response.
 * Shows per-dimension scores with feedback and overall score.
 */
export function EvaluationFeedback({
  result,
  className,
}: EvaluationFeedbackProps) {
  const { evaluation, compositeScore, newState } = result;

  const overallColor =
    compositeScore >= 80
      ? "text-green-500"
      : compositeScore >= 50
        ? "text-yellow-500"
        : "text-red-500";

  return (
    <Card className={cn("border-2", className)}>
      <CardContent className="space-y-4 p-6">
        {/* Overall score */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={cn("text-3xl font-bold", overallColor)}>
              {compositeScore}
            </span>
            <span className="text-sm text-muted-foreground">/100</span>
          </div>
          <Badge
            variant={
              newState === "MASTERED"
                ? "success"
                : newState === "LEARNING"
                  ? "warning"
                  : "secondary"
            }
          >
            → {newState}
          </Badge>
        </div>

        {/* Dimension scores */}
        <div className="space-y-3">
          <ScoreDimension
            label="Reading"
            score={evaluation.readingScore}
            feedback={evaluation.readingFeedback}
          />
          <ScoreDimension
            label="Meaning"
            score={evaluation.meaningScore}
            feedback={evaluation.meaningFeedback}
          />
          {evaluation.productionScore > 0 && (
            <ScoreDimension
              label="Production"
              score={evaluation.productionScore}
              feedback={evaluation.productionFeedback}
            />
          )}
        </div>

        {/* Confusion pattern */}
        {evaluation.confusionPattern && (
          <div className="flex items-start gap-2 rounded-lg bg-yellow-50 p-3 dark:bg-yellow-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 text-yellow-600" />
            <div className="text-sm">
              <span className="font-medium text-yellow-800 dark:text-yellow-200">
                Watch out:{" "}
              </span>
              <span className="text-yellow-700 dark:text-yellow-300">
                {evaluation.confusionPattern}
              </span>
            </div>
          </div>
        )}

        {/* Similar cards hint */}
        {evaluation.similarCardsHint && (
          <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 dark:bg-blue-950">
            <Lightbulb className="mt-0.5 h-4 w-4 text-blue-600" />
            <div className="text-sm text-blue-700 dark:text-blue-300">
              {evaluation.similarCardsHint}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ScoreDimension({
  label,
  score,
  feedback,
}: {
  label: string;
  score: number;
  feedback: string;
}) {
  const Icon = score >= 80 ? CheckCircle : score >= 50 ? AlertTriangle : XCircle;
  const color =
    score >= 80
      ? "text-green-500"
      : score >= 50
        ? "text-yellow-500"
        : "text-red-500";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className={cn("h-4 w-4", color)} />
          <span className="text-sm font-medium">{label}</span>
        </div>
        <span className={cn("text-sm font-bold", color)}>{score}%</span>
      </div>
      <p className="pl-6 text-xs text-muted-foreground">{feedback}</p>
    </div>
  );
}
