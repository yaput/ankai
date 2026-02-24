"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { trpc } from "@/lib/trpc/client";
import { useReviewStore } from "@/stores/review-store";
import { FlashcardDisplay } from "@/components/flashcard/flashcard-display";
import { RatingButtons } from "@/components/flashcard/rating-buttons";
import { ReviewProgress } from "@/components/flashcard/review-progress";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/loading-states";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { computeIntervalPreviews } from "@/lib/interval-preview";
import Link from "next/link";
import { Play, CheckCircle, RotateCcw } from "lucide-react";
import type { AnkiRating, RatingResult } from "@/types/review";

export default function ReviewPage() {
  const store = useReviewStore();
  const [noDueMessage, setNoDueMessage] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const getSession = trpc.review.getSession.useMutation();
  const rateCard = trpc.review.rateCard.useMutation();
  const endSession = trpc.review.endSession.useMutation();

  // Derived counts from results
  const ratingCounts = useMemo(() => store.ratingCounts(), [store.results]);
  const goodCount = ratingCounts.good + ratingCounts.easy;
  const againCount = ratingCounts.again + ratingCounts.hard;

  // Timer
  useEffect(() => {
    if (store.sessionId && !store.isComplete()) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [store.sessionId, store.isComplete, store.results.length]);

  // ── Start session ──────────────────────────────────────────────────────
  const startSession = useCallback(async () => {
    setNoDueMessage(null);
    try {
      const result = await getSession.mutateAsync({ sessionSize: 20 });
      if (!result.sessionId) {
        setNoDueMessage(result.message ?? "No cards are due for review right now.");
        return;
      }
      store.startSession(result.sessionId, result.cards);
      setElapsedSeconds(0);
    } catch (err) {
      console.error("Failed to start session:", err);
      setNoDueMessage("Failed to start review session. Please try again.");
    }
  }, [getSession, store]);

  // ── Rate card (Anki-style) ─────────────────────────────────────────────
  const handleRate = useCallback(
    async (rating: AnkiRating) => {
      const card = store.currentCard();
      if (!card || !store.sessionId || rateCard.isPending) return;

      try {
        const result = await rateCard.mutateAsync({
          sessionId: store.sessionId,
          cardId: card.id,
          rating,
        });

        const ratingResult: RatingResult = {
          cardId: result.cardId,
          rating: result.rating as AnkiRating,
          newState: result.newState,
          newInterval: result.newInterval,
          nextReviewAt: result.nextReviewAt,
          masteryScore: result.masteryScore,
        };

        store.recordRating(ratingResult);

        // Auto-advance to next card (or complete)
        if (store.currentIndex < store.cards.length - 1) {
          store.nextCard();
        }
      } catch (err) {
        console.error("Failed to rate card:", err);
      }
    },
    [store, rateCard]
  );

  // ── End session ────────────────────────────────────────────────────────
  const handleEndSession = useCallback(async () => {
    if (!store.sessionId) return;
    try {
      await endSession.mutateAsync({ sessionId: store.sessionId });
    } catch (err) {
      console.error("Failed to end session:", err);
    }
    store.endSession();
  }, [store, endSession]);

  // ── Keyboard shortcuts ─────────────────────────────────────────────────
  useKeyboardShortcuts({
    // Space or Enter → reveal card
    " ": () => {
      if (!store.isRevealed) store.reveal();
    },
    Enter: () => {
      if (!store.isRevealed) store.reveal();
    },
    // 1-4 → rate card (only when revealed)
    "1": () => {
      if (store.isRevealed) handleRate("again");
    },
    "2": () => {
      if (store.isRevealed) handleRate("hard");
    },
    "3": () => {
      if (store.isRevealed) handleRate("good");
    },
    "4": () => {
      if (store.isRevealed) handleRate("easy");
    },
    Escape: handleEndSession,
  });

  // ── Interval previews for current card ─────────────────────────────────
  const currentCard = store.currentCard();
  const intervalPreviews = useMemo(() => {
    if (!currentCard) return { again: "", hard: "", good: "", easy: "" };
    return computeIntervalPreviews({
      state: currentCard.progress?.state ?? null,
      easeFactor: currentCard.progress?.easeFactor ?? 2.5,
      intervalDays: currentCard.progress?.intervalDays ?? 0,
      reviewCount: currentCard.progress?.reviewCount ?? 0,
    });
  }, [currentCard]);

  // ═══════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════

  // No session started — show start screen
  if (!store.sessionId) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <Card className="max-w-md">
          <CardHeader className="text-center">
            <CardTitle>Review Session</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-center">
            <p className="text-sm text-muted-foreground">
              Start a review session to practice your flashcards.
              <br />
              Tap to reveal, then rate how well you knew it.
            </p>
            {noDueMessage && (
              <p className="rounded-md bg-muted px-4 py-2 text-sm text-muted-foreground">
                {noDueMessage}
              </p>
            )}
            <Button
              size="lg"
              onClick={startSession}
              disabled={getSession.isPending}
              className="gap-2"
            >
              <Play className="h-5 w-5" />
              {getSession.isPending ? "Loading..." : "Start Review"}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Session complete — show summary
  if (store.isComplete()) {
    const totalCards = store.results.length;
    const promoted = store.results.filter(
      (r) => r.newState === "REVIEW" || r.newState === "MASTERED"
    ).length;

    return (
      <div className="flex h-full items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
            <CardTitle className="mt-4">Session Complete!</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold">{totalCards}</p>
                <p className="text-xs text-muted-foreground">Cards Reviewed</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-green-600">
                  {ratingCounts.good + ratingCounts.easy}
                </p>
                <p className="text-xs text-muted-foreground">Good / Easy</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-red-600">
                  {ratingCounts.again}
                </p>
                <p className="text-xs text-muted-foreground">Again</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{promoted}</p>
                <p className="text-xs text-muted-foreground">Promoted</p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button onClick={startSession} className="flex-1 gap-2">
                <RotateCcw className="h-4 w-4" />
                New Session
              </Button>
              <Button variant="outline" className="flex-1" asChild>
                <Link href="/dashboard">Dashboard</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // No card to display
  if (!currentCard) {
    return <EmptyState title="No cards" description="No cards available for review." />;
  }

  // ── Active review — the main Anki-style flow ──────────────────────────
  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col gap-6 p-6">
      {/* Progress bar */}
      <ReviewProgress
        currentIndex={store.results.length}
        totalCards={store.cards.length}
        correctCount={goodCount}
        incorrectCount={againCount}
        skippedCount={0}
        elapsedSeconds={elapsedSeconds}
      />

      {/* Flashcard — tap to reveal */}
      <FlashcardDisplay
        card={currentCard}
        isRevealed={store.isRevealed}
        onReveal={store.reveal}
      />

      {/* Rating buttons — only visible after reveal */}
      {store.isRevealed && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
          <RatingButtons
            intervals={intervalPreviews}
            onRate={handleRate}
            disabled={rateCard.isPending}
          />
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Press 1-4 to rate &middot; Space to reveal &middot; Esc to end
          </p>
        </div>
      )}

      {/* End session button */}
      <div className="flex justify-center">
        <Button variant="ghost" size="sm" onClick={handleEndSession}>
          End Session
        </Button>
      </div>
    </div>
  );
}
