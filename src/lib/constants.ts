/** Application-wide constants */

/** Maximum cards in a review session */
export const DEFAULT_SESSION_SIZE = 20;
export const MAX_SESSION_SIZE = 50;

/** Card states in progression order */
export const CARD_STATE_ORDER = ["NEW", "LEARNING", "REVIEW", "MASTERED"] as const;

/** Scheduling algorithm weights */
export const SCHEDULING_WEIGHTS = {
  reading: 0.30,
  meaning: 0.30,
  production: 0.25,
  speed: 0.15,
} as const;

/** Speed thresholds in milliseconds */
export const SPEED_THRESHOLDS = {
  excellent: 3000,  // < 3s → 100
  good: 6000,       // < 6s → 75
  slow: 12000,      // < 12s → 50
  // > 12s → 25
} as const;

/** Interval multiplier brackets (score → multiplier) */
export const INTERVAL_BRACKETS = [
  { minScore: 90, multiplier: 2.5 },
  { minScore: 70, multiplier: 1.8 },
  { minScore: 50, multiplier: 1.0 },
  { minScore: 30, multiplier: 0.5 },
  { minScore: 0, multiplier: 0 }, // Reset
] as const;

/** Maximum interval in days */
export const MAX_INTERVAL_DAYS = 365;

/** Minimum reviews before a card can reach MASTERED */
export const MASTERY_MIN_REVIEWS = 3;

/** Minimum composite score for MASTERED state */
export const MASTERY_MIN_SCORE = 90;

/** Conversation tier unlock thresholds (cards in LEARNING + REVIEW + MASTERED) */
export const CONVERSATION_TIER_THRESHOLDS = {
  1: 20,
  2: 100,
  3: 300,
  4: 700,
  5: 1200,
} as const;

/** Minimum cards to access conversation */
export const MIN_CARDS_FOR_CONVERSATION = 20;

/** Free tier limits */
export const FREE_TIER_LIMITS = {
  maxCards: 50,
  maxConversationsPerDay: 3,
  maxReviewSessionSize: 20,
} as const;

/** Pro tier limits */
export const PRO_TIER_LIMITS = {
  maxCards: Infinity,
  maxConversationsPerDay: Infinity,
  maxReviewSessionSize: 50,
} as const;

/** Anki field separator (Unit Separator character) */
export const ANKI_FIELD_SEPARATOR = "\x1f";

/** OpenAI model identifiers */
export const LLM_MODELS = {
  evaluation: "gpt-4o-mini",
  conversation: "gpt-4o",
  tts: "tts-1",
  stt: "whisper-1",
} as const;

/** TTS voice for Japanese */
export const TTS_VOICE = "nova" as const;
