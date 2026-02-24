"use client";

import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, BookOpen, Image, AlertTriangle, ArrowRight } from "lucide-react";
import type { ImportResult } from "@/types/card";

interface ImportSummaryProps {
  result: ImportResult;
  onStartReview: () => void;
  onViewCards: () => void;
  className?: string;
}

/**
 * Post-import results display showing deck name, card count,
 * media info, warnings, and navigation actions.
 */
export function ImportSummary({
  result,
  onStartReview,
  onViewCards,
  className,
}: ImportSummaryProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-green-500" />
          Import Complete
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Deck info */}
        <div className="rounded-lg bg-muted/50 p-4">
          <h3 className="text-lg font-semibold">{result.deckName}</h3>
          <div className="mt-2 flex flex-wrap gap-3">
            <Badge variant="secondary" className="gap-1">
              <BookOpen className="h-3 w-3" />
              {result.totalCards} cards
            </Badge>
            {result.mediaUploaded > 0 && (
              <Badge variant="secondary" className="gap-1">
                <Image className="h-3 w-3" />
                {result.mediaUploaded} media files
              </Badge>
            )}
          </div>
        </div>

        {/* Import stats */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Cards imported:</span>
            <span className="ml-2 font-medium">{result.totalCards}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Media uploaded:</span>
            <span className="ml-2 font-medium">{result.mediaUploaded}</span>
          </div>
        </div>

        {/* Errors */}
        {result.errors.length > 0 && (
          <div className="space-y-2">
            <h4 className="flex items-center gap-1 text-sm font-medium text-yellow-600">
              <AlertTriangle className="h-4 w-4" />
              Warnings
            </h4>
            <ul className="space-y-1 pl-5 text-xs text-muted-foreground">
              {result.errors.map((error, i) => (
                <li key={i} className="list-disc">
                  {error}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <Button onClick={onStartReview} className="gap-2">
            Start Reviewing
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={onViewCards}>
            Browse Cards
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
