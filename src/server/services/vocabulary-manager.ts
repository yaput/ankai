import { db } from "@/server/db";
import type { Prisma } from "@prisma/client";

export interface VocabularyWhitelistItem {
  cardId: string;
  kanji: string;
  reading: string;
  meaning: string;
  masteryScore: number;
}

interface VocabularyStats {
  totalLearned: number;
  totalMastered: number;
  totalInProgress: number;
  recentlyLearned: VocabularyWhitelistItem[];
}

/**
 * Build the vocabulary whitelist for conversation practice.
 *
 * Only includes cards the user has reviewed at least once and
 * whose LLM mastery score meets the minimum threshold.
 *
 * @param userId - The authenticated user ID
 * @param deckId - Optional: scope to a specific deck
 * @param minMastery - Minimum mastery score (0-1) to include (default: 0.3)
 */
export async function getVocabularyWhitelist(
  userId: string,
  deckId?: string,
  minMastery: number = 0.3
): Promise<VocabularyWhitelistItem[]> {
  const where: Prisma.CardProgressWhereInput = {
    userId,
    llmMasteryScore: { gte: minMastery },
    reviewCount: { gt: 0 },
    ...(deckId ? { card: { deckId } } : {}),
  };

  const progressRecords = await db.cardProgress.findMany({
    where,
    select: {
      cardId: true,
      llmMasteryScore: true,
      card: {
        select: {
          id: true,
          kanji: true,
          reading: true,
          meaning: true,
        },
      },
    },
    orderBy: { llmMasteryScore: "desc" },
  });

  return progressRecords.map((p) => ({
    cardId: p.card.id,
    kanji: p.card.kanji,
    reading: p.card.reading,
    meaning: p.card.meaning,
    masteryScore: p.llmMasteryScore,
  }));
}

/**
 * Get a vocabulary whitelist constrained to a specific tier's requirements.
 *
 * Higher tiers include more vocabulary items. Lower tiers restrict
 * to only the most mastered items for simpler conversations.
 */
export async function getTieredVocabulary(
  userId: string,
  tier: number,
  deckId?: string
): Promise<VocabularyWhitelistItem[]> {
  const whitelist = await getVocabularyWhitelist(userId, deckId, 0.3);

  // Tier determines how many words the conversation can use
  const maxWords =
    tier <= 1 ? 50 : tier <= 2 ? 100 : tier <= 3 ? 200 : tier <= 4 ? 400 : whitelist.length;

  return whitelist.slice(0, maxWords);
}

/**
 * Record vocabulary usage from a conversation turn.
 * Links conversation messages to specific cards for tracking.
 */
export async function recordVocabUsage(
  conversationSessionId: string,
  usages: Array<{
    cardId: string;
    usedCorrectly: boolean;
  }>
): Promise<void> {
  if (usages.length === 0) return;

  await db.conversationVocabUsage.createMany({
    data: usages.map((u) => ({
      conversationSessionId,
      cardId: u.cardId,
      usedCorrectly: u.usedCorrectly,
    })),
  });
}

/**
 * Get the user's vocabulary statistics for the dashboard.
 */
export async function getVocabularyStats(
  userId: string,
  deckId?: string
): Promise<VocabularyStats> {
  const where: Prisma.CardProgressWhereInput = {
    userId,
    reviewCount: { gt: 0 },
    ...(deckId ? { card: { deckId } } : {}),
  };

  const [totalLearned, totalMastered, recentProgress] = await Promise.all([
    db.cardProgress.count({ where }),
    db.cardProgress.count({
      where: { ...where, state: "MASTERED" },
    }),
    db.cardProgress.findMany({
      where,
      select: {
        cardId: true,
        llmMasteryScore: true,
        card: {
          select: {
            id: true,
            kanji: true,
            reading: true,
            meaning: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 10,
    }),
  ]);

  return {
    totalLearned,
    totalMastered,
    totalInProgress: totalLearned - totalMastered,
    recentlyLearned: recentProgress.map((p) => ({
      cardId: p.card.id,
      kanji: p.card.kanji,
      reading: p.card.reading,
      meaning: p.card.meaning,
      masteryScore: p.llmMasteryScore,
    })),
  };
}

/**
 * Get vocabulary items that were used in conversations but had errors.
 * These should be prioritized in upcoming reviews.
 */
export async function getConversationWeakWords(
  userId: string,
  limit: number = 20
): Promise<VocabularyWhitelistItem[]> {
  const weakUsages = await db.conversationVocabUsage.groupBy({
    by: ["cardId"],
    where: {
      usedCorrectly: false,
      conversationSession: { userId },
    },
    _count: { cardId: true },
    orderBy: { _count: { cardId: "desc" } },
    take: limit,
  });

  if (weakUsages.length === 0) return [];

  const cardIds = weakUsages.map((u) => u.cardId);

  const progressRecords = await db.cardProgress.findMany({
    where: {
      userId,
      cardId: { in: cardIds },
    },
    select: {
      cardId: true,
      llmMasteryScore: true,
      card: {
        select: {
          id: true,
          kanji: true,
          reading: true,
          meaning: true,
        },
      },
    },
  });

  return progressRecords.map((p) => ({
    cardId: p.card.id,
    kanji: p.card.kanji,
    reading: p.card.reading,
    meaning: p.card.meaning,
    masteryScore: p.llmMasteryScore,
  }));
}

/**
 * Determine which conversation tier the user qualifies for
 * based on their mastered vocabulary count.
 */
export async function determineUserTier(
  userId: string,
  deckId?: string
): Promise<number> {
  // Count cards the user has reviewed at least once.
  // With Anki-style rating the llmMasteryScore varies by rating
  // (again=0.10, hard=0.40 …) so we only require reviewCount > 0.
  const learnedCount = await db.cardProgress.count({
    where: {
      userId,
      reviewCount: { gt: 0 },
      ...(deckId ? { card: { deckId } } : {}),
    },
  });

  // Thresholds aligned with CONVERSATION_TIERS minCards values
  if (learnedCount >= 1200) return 5;
  if (learnedCount >= 700) return 4;
  if (learnedCount >= 300) return 3;
  if (learnedCount >= 100) return 2;
  if (learnedCount >= 20) return 1;
  return 0; // Not enough vocab for conversation
}
