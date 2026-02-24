/** Conversation difficulty tiers */
export const CONVERSATION_TIERS = {
  1: { name: "Basics", minCards: 20, scenarios: ["self-introduction", "greetings", "numbers", "time"] },
  2: { name: "Daily Life", minCards: 100, scenarios: ["shopping", "restaurant", "directions", "weather"] },
  3: { name: "Social", minCards: 300, scenarios: ["hobbies", "family", "making-plans", "opinions"] },
  4: { name: "Storytelling", minCards: 700, scenarios: ["experiences", "stories", "discussions"] },
  5: { name: "Free Talk", minCards: 1200, scenarios: ["open-conversation"] },
} as const;

export type ConversationTier = keyof typeof CONVERSATION_TIERS;

/** A message in a conversation */
export interface ConversationMessage {
  id: string;
  role: "user" | "assistant" | "system";
  contentText: string;
  contentAudioUrl?: string;
  pronunciationFeedback?: PronunciationFeedback;
  createdAt: string;
}

/** Pronunciation feedback from STT comparison */
export interface PronunciationFeedback {
  transcribedText: string;
  expectedText?: string;
  accuracy: number;          // 0-100
  issues: PronunciationIssue[];
}

export interface PronunciationIssue {
  word: string;
  expected: string;
  heard: string;
  suggestion: string;
}

/** Vocabulary usage detected in conversation */
export interface VocabUsage {
  cardId: string;
  word: string;
  usedCorrectly: boolean;
  context: string;
}

/** Conversation session state for the client */
export interface ConversationState {
  sessionId: string | null;
  messages: ConversationMessage[];
  scenario: string;
  tier: ConversationTier;
  isRecording: boolean;
  isProcessing: boolean;
  vocabUsed: VocabUsage[];
}

/** Available scenario for the user based on progress */
export interface AvailableScenario {
  tier: ConversationTier;
  tierName: string;
  scenario: string;
  displayName: string;
  description: string;
  isUnlocked: boolean;
  requiredCards: number;
  userCards: number;
}
