"use client";

import { create } from "zustand";
import type { CardWithProgress } from "@/types/card";
import type { AnkiRating, RatingResult } from "@/types/review";

interface ReviewStore {
  // Session state
  sessionId: string | null;
  cards: CardWithProgress[];
  currentIndex: number;
  results: RatingResult[];
  startedAt: string | null;

  // UI state
  isRevealed: boolean;
  isRating: boolean; // true while the rating API call is in-flight

  // Actions
  startSession: (sessionId: string, cards: CardWithProgress[]) => void;
  reveal: () => void;
  recordRating: (result: RatingResult) => void;
  nextCard: () => void;
  endSession: () => void;

  // Computed
  isComplete: () => boolean;
  currentCard: () => CardWithProgress | null;
  progress: () => { current: number; total: number; percentage: number };
  ratingCounts: () => Record<AnkiRating, number>;
}

export const useReviewStore = create<ReviewStore>((set, get) => ({
  // Initial state
  sessionId: null,
  cards: [],
  currentIndex: 0,
  results: [],
  startedAt: null,

  isRevealed: false,
  isRating: false,

  // Actions
  startSession: (sessionId, cards) =>
    set({
      sessionId,
      cards,
      currentIndex: 0,
      results: [],
      startedAt: new Date().toISOString(),
      isRevealed: false,
      isRating: false,
    }),

  reveal: () => set({ isRevealed: true }),

  recordRating: (result) =>
    set((state) => ({
      results: [...state.results, result],
      isRating: false,
    })),

  nextCard: () => {
    const state = get();
    if (state.currentIndex < state.cards.length - 1) {
      set({
        currentIndex: state.currentIndex + 1,
        isRevealed: false,
        isRating: false,
      });
    }
  },

  endSession: () =>
    set({
      sessionId: null,
      cards: [],
      currentIndex: 0,
      results: [],
      startedAt: null,
      isRevealed: false,
      isRating: false,
    }),

  // Computed
  isComplete: () => {
    const state = get();
    return state.results.length >= state.cards.length && state.cards.length > 0;
  },

  currentCard: () => {
    const state = get();
    return state.cards[state.currentIndex] ?? null;
  },

  progress: () => {
    const state = get();
    const total = state.cards.length;
    return {
      current: state.results.length,
      total,
      percentage: total > 0 ? Math.round((state.results.length / total) * 100) : 0,
    };
  },

  ratingCounts: () => {
    const state = get();
    const counts: Record<AnkiRating, number> = { again: 0, hard: 0, good: 0, easy: 0 };
    for (const r of state.results) {
      counts[r.rating]++;
    }
    return counts;
  },
}));
