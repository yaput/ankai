import OpenAI from "openai";
import { z } from "zod";
import { LLM_MODELS } from "@/lib/constants";
import type { LLMEvaluation } from "@/types/review";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/** Zod schema for LLM evaluation response — runtime validation */
const evaluationResponseSchema = z.object({
  reading_score: z.number().min(0).max(100),
  reading_feedback: z.string(),
  meaning_score: z.number().min(0).max(100),
  meaning_feedback: z.string(),
  production_score: z.number().min(0).max(100).optional().default(0),
  production_feedback: z.string().optional().default(""),
  confusion_pattern: z.string().nullable().optional().default(null),
  similar_cards_hint: z.string().nullable().optional().default(null),
});

interface EvaluationInput {
  kanji: string;
  expectedReading: string;
  expectedMeaning: string;
  userReading: string;
  userMeaning: string;
  userSentence?: string;
}

/**
 * Evaluate a user's flashcard response using LLM.
 *
 * Uses GPT-4o-mini with structured JSON output for cost efficiency
 * (~$0.001 per evaluation). The LLM assesses:
 * - Reading accuracy (was the hiragana correct?)
 * - Meaning accuracy (was the English meaning correct?)
 * - Production quality (if a sentence was provided)
 * - Confusion patterns (common mistake categories)
 */
export async function evaluateCardResponse(
  input: EvaluationInput
): Promise<LLMEvaluation> {
  const { kanji, expectedReading, expectedMeaning, userReading, userMeaning, userSentence } = input;

  const sentenceBlock = userSentence
    ? `\nLearner's sentence using the word: "${userSentence}"\n\nAlso evaluate the sentence for:\n- Grammar correctness\n- Appropriate usage of the target word\n- Naturalness in Japanese\nProvide production_score (0-100) and production_feedback.`
    : "";

  const prompt = `You are a Japanese language evaluation assistant. Evaluate the learner's response for the flashcard below. Return ONLY valid JSON.

Card:
- Kanji/Word: ${kanji}
- Expected Reading (hiragana): ${expectedReading}
- Expected Meaning (English): ${expectedMeaning}

Learner's Response:
- Typed Reading: "${userReading}"
- Typed Meaning: "${userMeaning}"${sentenceBlock}

Scoring rules:
- reading_score: 100 if exact match, 75-95 for minor errors (e.g., one character off, conjugation variant), 30-70 for partially correct, 0-30 for wrong
- meaning_score: 100 if semantically correct (synonyms OK), 50-95 for partially correct, 0-50 for wrong
- Be generous with meaning — accept synonyms and reasonable paraphrases
- Identify confusion_pattern if applicable (e.g., "similar_kanji", "verb_conjugation", "counter_confusion", "homophone_confusion")

Return JSON:
{
  "reading_score": <0-100>,
  "reading_feedback": "<brief feedback>",
  "meaning_score": <0-100>,
  "meaning_feedback": "<brief feedback>",
  "production_score": <0-100>,
  "production_feedback": "<brief feedback or empty>",
  "confusion_pattern": "<null or pattern name>",
  "similar_cards_hint": "<null or suggestion>"
}`;

  try {
    const response = await openai.chat.completions.create({
      model: LLM_MODELS.evaluation,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.1, // Low temperature for consistent scoring
      max_tokens: 300,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new LLMEvaluationError("Empty response from LLM");
    }

    const parsed = JSON.parse(content);
    const validated = evaluationResponseSchema.parse(parsed);

    return {
      readingScore: validated.reading_score,
      readingFeedback: validated.reading_feedback,
      meaningScore: validated.meaning_score,
      meaningFeedback: validated.meaning_feedback,
      productionScore: validated.production_score,
      productionFeedback: validated.production_feedback,
      confusionPattern: validated.confusion_pattern,
      similarCardsHint: validated.similar_cards_hint,
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new LLMEvaluationError(
        `Invalid LLM response format: ${error.message}`
      );
    }
    if (error instanceof LLMEvaluationError) throw error;

    // Fallback to simple string matching when LLM is unavailable
    return fallbackEvaluation(input);
  }
}

/**
 * Fallback evaluation using string comparison.
 * Used when LLM is unavailable (rate limited, API key missing, etc.)
 */
function fallbackEvaluation(input: EvaluationInput): LLMEvaluation {
  const readingMatch =
    input.userReading.trim().toLowerCase() ===
    input.expectedReading.trim().toLowerCase();
  const meaningMatch = input.userMeaning
    .trim()
    .toLowerCase()
    .includes(input.expectedMeaning.trim().toLowerCase().split(",")[0].trim());

  return {
    readingScore: readingMatch ? 100 : 0,
    readingFeedback: readingMatch
      ? "Correct!"
      : `Expected: ${input.expectedReading}`,
    meaningScore: meaningMatch ? 100 : 0,
    meaningFeedback: meaningMatch
      ? "Correct!"
      : `Expected: ${input.expectedMeaning}`,
    productionScore: 0,
    productionFeedback: "",
    confusionPattern: null,
    similarCardsHint: null,
  };
}

export class LLMEvaluationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LLMEvaluationError";
  }
}
