import OpenAI from "openai";
import { LLM_MODELS } from "@/lib/constants";
import type { ConversationMessage, VocabUsage } from "@/types/conversation";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface VocabularyItem {
  cardId: string;
  kanji: string;
  reading: string;
  meaning: string;
}

interface ConversationTurnInput {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  userMessage: string;
  vocabulary: VocabularyItem[];
  scenario: string;
  tier: number;
}

interface ConversationTurnOutput {
  assistantMessage: string;
  vocabUsed: VocabUsage[];
}

/**
 * Build the system prompt for a vocabulary-constrained conversation.
 *
 * The LLM is strictly instructed to only use words from the learner's
 * vocabulary whitelist, with basic particles/grammar allowed freely.
 */
function buildSystemPrompt(
  vocabulary: VocabularyItem[],
  scenario: string,
  tier: number
): string {
  const vocabList = vocabulary
    .map((v) => `${v.kanji} (${v.reading}) — ${v.meaning}`)
    .join("\n");

  const difficultyGuide =
    tier <= 2
      ? "Use very short, simple sentences (です/ます form). Ask basic questions."
      : tier <= 3
        ? "Use natural conversational Japanese. Mix casual and polite forms."
        : "Use natural Japanese. Include compound sentences and varied expressions.";

  return `You are a friendly Japanese conversation partner helping a learner practice speaking.

## CRITICAL VOCABULARY CONSTRAINT
You MUST ONLY use content words (nouns, verbs, adjectives, adverbs) from the learner's vocabulary list below.
- Particles (は、が、を、に、で、と、も、の、へ、から、まで) are freely allowed.
- Copulas and auxiliaries (です、ます、ている、てある、たい、etc.) are freely allowed.
- Basic conjunctions (そして、でも、だから、けど) are freely allowed.
- Numbers, time words, and pronouns (私、あなた、これ、それ) are freely allowed.
- If you MUST use a word NOT on the list, put its meaning in parentheses: 図書館(library)

## LEARNER'S VOCABULARY (${vocabulary.length} words)
${vocabList}

## CONVERSATION RULES
1. Scenario: ${scenario}
2. ${difficultyGuide}
3. Keep turns to 1-3 sentences.
4. Naturally encourage the learner to use target vocabulary.
5. If the learner makes a mistake, gently correct it in your response.
6. Respond in Japanese. After your Japanese response, add an English translation on a new line prefixed with "EN: ".
7. At the end of each response, add a hidden metadata line:
   <!--VOCAB:word1,word2,word3-->
   listing the vocabulary words (kanji form) you used from the whitelist.

Start the conversation naturally based on the scenario.`;
}

/**
 * Process a conversation turn: send user message, get AI response.
 *
 * Returns the assistant's message and vocabulary usage metadata.
 */
export async function processConversationTurn(
  input: ConversationTurnInput
): Promise<ConversationTurnOutput> {
  const systemPrompt = buildSystemPrompt(
    input.vocabulary,
    input.scenario,
    input.tier
  );

  const messages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }> = [
    { role: "system", content: systemPrompt },
    ...input.messages,
    { role: "user", content: input.userMessage },
  ];

  const response = await openai.chat.completions.create({
    model: LLM_MODELS.conversation,
    messages,
    temperature: 0.7,
    max_tokens: 500,
  });

  const rawContent = response.choices[0]?.message?.content ?? "";

  // Extract vocabulary metadata from hidden comment
  const vocabUsed = extractVocabMetadata(rawContent, input.vocabulary);

  // Strip the hidden metadata from the visible message
  const assistantMessage = rawContent
    .replace(/<!--VOCAB:[^>]*-->/g, "")
    .trim();

  return {
    assistantMessage,
    vocabUsed,
  };
}

/**
 * Stream a conversation turn for real-time display.
 * Returns an async iterator of text chunks.
 */
export async function* streamConversationTurn(
  input: ConversationTurnInput
): AsyncGenerator<string> {
  const systemPrompt = buildSystemPrompt(
    input.vocabulary,
    input.scenario,
    input.tier
  );

  const messages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }> = [
    { role: "system", content: systemPrompt },
    ...input.messages,
    { role: "user", content: input.userMessage },
  ];

  const stream = await openai.chat.completions.create({
    model: LLM_MODELS.conversation,
    messages,
    temperature: 0.7,
    max_tokens: 500,
    stream: true,
  });

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) {
      yield delta;
    }
  }
}

/** Extract vocabulary usage from the hidden VOCAB metadata comment */
function extractVocabMetadata(
  content: string,
  vocabulary: VocabularyItem[]
): VocabUsage[] {
  const match = content.match(/<!--VOCAB:([^>]*)-->/);
  if (!match) return [];

  const usedWords = match[1]
    .split(",")
    .map((w) => w.trim())
    .filter(Boolean);

  const vocabMap = new Map(vocabulary.map((v) => [v.kanji, v]));

  return usedWords
    .map((word) => {
      const item = vocabMap.get(word);
      if (!item) return null;
      return {
        cardId: item.cardId,
        word: item.kanji,
        usedCorrectly: true, // AI used it correctly by default
        context: content.split("<!--")[0].trim(),
      };
    })
    .filter((v): v is VocabUsage => v !== null);
}

/**
 * Generate a conversation opening based on the scenario.
 * Called when starting a new conversation session.
 */
export async function generateConversationOpening(
  vocabulary: VocabularyItem[],
  scenario: string,
  tier: number
): Promise<ConversationTurnOutput> {
  return processConversationTurn({
    messages: [],
    userMessage:
      "Please start the conversation. (This is a system instruction, not a learner message.)",
    vocabulary,
    scenario,
    tier,
  });
}
