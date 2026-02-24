import type { Card, CardProgress, CardState } from "@prisma/client";

/** Card with its progress data joined */
export type CardWithProgress = Card & {
  progress: CardProgress | null;
};

/** Parsed card from .apkg before DB insertion */
export interface ParsedCard {
  kanji: string;
  reading: string;
  meaning: string;
  exampleSentence: string | null;
  exampleTranslation: string | null;
  imageFilename: string | null;
  audioFilename: string | null;
  tags: string[];
  sortOrder: number;
}

/** Result of importing an .apkg file */
export interface ImportResult {
  deckId: string;
  deckName: string;
  totalCards: number;
  mediaUploaded: number;
  errors: string[];
}

/** Card browse filters */
export interface CardFilters {
  search?: string;
  state?: CardState;
  tags?: string[];
  page: number;
  pageSize: number;
}

/** Card list page response */
export interface CardListResponse {
  cards: CardWithProgress[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
