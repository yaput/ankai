import type { CardWithProgress } from "./card";

/** Anki-style discrete rating */
export type AnkiRating = "again" | "hard" | "good" | "easy";

/** Result of rating a card in Anki-style review */
export interface RatingResult {
  cardId: string;
  rating: AnkiRating;
  newState: string;
  newInterval: number;
  nextReviewAt: string; // ISO date
  masteryScore: number;
}

/** A single card evaluation from the LLM */
export interface LLMEvaluation {
  readingScore: number;      // 0-100
  readingFeedback: string;
  meaningScore: number;      // 0-100
  meaningFeedback: string;
  productionScore: number;   // 0-100 (0 if not evaluated)
  productionFeedback: string;
  confusionPattern: string | null;
  similarCardsHint: string | null;
}

/** User's response for a single card during review */
export interface CardResponse {
  cardId: string;
  readingInput: string;
  meaningInput: string;
  sentenceInput?: string;
  responseTimeMs: number;
}

/** Result of evaluating a card response */
export interface EvaluationResult {
  cardId: string;
  evaluation: LLMEvaluation;
  compositeScore: number;    // 0-100
  newState: string;
  newInterval: number;
  nextReviewAt: string;      // ISO date
}

/** Active review session state */
export interface ReviewSessionState {
  sessionId: string;
  cards: CardWithProgress[];
  currentIndex: number;
  results: EvaluationResult[];
  startedAt: string;         // ISO date
}

/** Review session summary */
export interface ReviewSessionSummary {
  sessionId: string;
  totalCards: number;
  averageScore: number;
  accuracyRate: number;
  cardsPromoted: number;     // cards that moved up a state
  cardsDemoted: number;      // cards that moved down a state
  confusionPatterns: string[];
  duration: number;          // seconds
}
