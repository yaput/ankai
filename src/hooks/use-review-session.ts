"use client";

import { useCallback } from "react";
import { trpc } from "@/lib/trpc/client";
import { useReviewStore } from "@/stores/review-store";
import type { AnkiRating, RatingResult } from "@/types/review";

/**
 * Hook that orchestrates an Anki-style review session:
 * fetch cards → show front → reveal → rate (Again/Hard/Good/Easy) → next
 */
export function useReviewSession(deckId?: string) {
  const store = useReviewStore();

  const getSessionMutation = trpc.review.getSession.useMutation();
  const rateCardMutation = trpc.review.rateCard.useMutation();
  const endSessionMutation = trpc.review.endSession.useMutation();

  const startSession = useCallback(async () => {
    const result = await getSessionMutation.mutateAsync({
      deckId,
    });

    if (result.sessionId && result.cards.length > 0) {
      store.startSession(result.sessionId, result.cards);
    }

    return result;
  }, [deckId, getSessionMutation, store]);

  const rateCard = useCallback(
    async (rating: AnkiRating) => {
      if (!store.sessionId) return;
      const card = store.currentCard();
      if (!card) return;

      const result = await rateCardMutation.mutateAsync({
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

      if (store.currentIndex < store.cards.length - 1) {
        store.nextCard();
      }
    },
    [store, rateCardMutation]
  );

  const endSession = useCallback(async () => {
    if (!store.sessionId) return null;

    const summary = await endSessionMutation.mutateAsync({
      sessionId: store.sessionId,
    });

    store.endSession();
    return summary;
  }, [store, endSessionMutation]);

  return {
    // State
    sessionId: store.sessionId,
    currentCard: store.currentCard(),
    isRevealed: store.isRevealed,
    results: store.results,
    progress: store.progress(),
    isComplete: store.isComplete(),
    isLoading: getSessionMutation.isPending,
    isRating: rateCardMutation.isPending,

    // Actions
    startSession,
    reveal: store.reveal,
    rateCard,
    endSession,
  };
}
