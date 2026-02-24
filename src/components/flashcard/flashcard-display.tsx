"use client";

import { cn } from "@/lib/utils";
import { KanjiDisplay } from "@/components/shared/kanji-display";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { CardWithProgress } from "@/types/card";
import { Volume2 } from "lucide-react";
import { useAudioPlayback } from "@/hooks/use-audio-playback";

interface FlashcardDisplayProps {
  card: CardWithProgress;
  /** Whether the back of the card (reading, meaning, example) is revealed */
  isRevealed: boolean;
  /** Called when user taps/clicks the card to reveal the back */
  onReveal?: () => void;
  className?: string;
}

const STATE_COLORS: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  NEW: "secondary",
  LEARNING: "warning",
  REVIEW: "default",
  MASTERED: "success",
};

/**
 * Main flashcard display — Anki-style front/back card.
 *
 * Front: Kanji + audio button. Tap to reveal.
 * Back: Reading + meaning + example sentence.
 */
export function FlashcardDisplay({
  card,
  isRevealed,
  onReveal,
  className,
}: FlashcardDisplayProps) {
  const audio = useAudioPlayback();

  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-shadow",
        !isRevealed && "cursor-pointer hover:shadow-lg",
        className
      )}
      onClick={() => {
        if (!isRevealed && onReveal) onReveal();
      }}
      role={!isRevealed ? "button" : undefined}
      tabIndex={!isRevealed ? 0 : undefined}
      onKeyDown={(e) => {
        if (!isRevealed && onReveal && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onReveal();
        }
      }}
    >
      <CardContent className="flex flex-col items-center gap-6 p-8">
        {/* State badge */}
        {card.progress && (
          <Badge
            variant={STATE_COLORS[card.progress.state] ?? "secondary"}
            className="absolute right-4 top-4"
          >
            {card.progress.state}
          </Badge>
        )}

        {/* Kanji — always visible */}
        <div className="text-center">
          <KanjiDisplay
            text={card.kanji}
            reading={isRevealed ? card.reading : undefined}
            showFurigana={isRevealed}
            size="xl"
          />
        </div>

        {/* Tap to reveal hint */}
        {!isRevealed && (
          <p className="text-sm text-muted-foreground animate-pulse">
            Tap to reveal answer
          </p>
        )}

        {/* ── Revealed content ────────────────────────────────────── */}
        {isRevealed && (
          <div className="flex w-full flex-col items-center gap-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
            {/* Audio button — shown after reveal */}
            {card.audioUrl && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  audio.play(card.audioUrl!);
                }}
                className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
                aria-label="Play pronunciation"
              >
                <Volume2 className={cn("h-6 w-6", audio.isPlaying && "text-primary animate-pulse")} />
              </button>
            )}

            {/* Divider */}
            <div className="h-px w-full bg-border" />

            {/* Reading */}
            <p className="font-japanese text-xl text-muted-foreground">
              {card.reading}
            </p>

            {/* Meaning */}
            <p className="text-lg font-medium">{card.meaning}</p>

            {/* Example sentence */}
            {card.exampleSentence && (
              <div className="mt-2 w-full rounded-lg bg-muted/50 p-4 text-center">
                <p className="font-japanese text-base">{card.exampleSentence}</p>
                {card.exampleTranslation && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {card.exampleTranslation}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Mastery bar */}
        {card.progress && (
          <div className="w-full max-w-xs">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Mastery</span>
              <span>{Math.round(card.progress.llmMasteryScore * 100)}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{
                  width: `${Math.round(card.progress.llmMasteryScore * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
