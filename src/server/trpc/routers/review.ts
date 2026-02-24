import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../init";
import { TRPCError } from "@trpc/server";
import { evaluateCardResponse } from "@/server/services/llm-evaluator";
import { calculateSchedule, calculateScheduleFromRating } from "@/server/services/scheduling-engine";
import { keyToProxyUrl } from "@/server/services/media-storage";
import { DEFAULT_SESSION_SIZE } from "@/lib/constants";
import { type CardState, ResponseType } from "@prisma/client";
import type { AnkiRating } from "@/types/review";

export const reviewRouter = createTRPCRouter({
  /** Get cards due for review in a new session */
  getSession: protectedProcedure
    .input(
      z.object({
        deckId: z.string().optional(),
        sessionSize: z.number().int().min(1).max(50).default(DEFAULT_SESSION_SIZE),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const now = new Date();

      // Get cards due for review
      const dueCards = await ctx.db.card.findMany({
        where: {
          deck: { userId },
          ...(input.deckId ? { deckId: input.deckId } : {}),
          OR: [
            // Cards with progress that are due
            {
              progress: {
                userId,
                nextReviewAt: { lte: now },
                state: { not: "MASTERED" },
              },
            },
            // New cards without progress
            { progress: null },
          ],
        },
        include: { progress: true },
        orderBy: [
          // Prioritize overdue cards, then new cards
          { progress: { nextReviewAt: "asc" } },
          { sortOrder: "asc" },
        ],
        take: input.sessionSize,
      });

      if (dueCards.length === 0) {
        return { sessionId: null, cards: [], message: "No cards due for review!" };
      }

      // Create a review session
      const session = await ctx.db.reviewSession.create({
        data: { userId },
      });

      // Resolve S3 keys to proxy URLs for client-side media playback
      const cardsWithMediaUrls = dueCards.map((card) => ({
        ...card,
        audioUrl: card.audioUrl ? keyToProxyUrl(card.audioUrl) : null,
        imageUrl: card.imageUrl ? keyToProxyUrl(card.imageUrl) : null,
      }));

      return {
        sessionId: session.id,
        cards: cardsWithMediaUrls,
        message: null,
      };
    }),

  /** Submit a card response for LLM evaluation */
  submitResponse: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
        cardId: z.string(),
        readingInput: z.string(),
        meaningInput: z.string(),
        sentenceInput: z.string().optional(),
        responseTimeMs: z.number().int().min(0),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Verify session ownership
      const session = await ctx.db.reviewSession.findFirst({
        where: { id: input.sessionId, userId },
      });
      if (!session) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
      }

      // Get the card
      const card = await ctx.db.card.findFirst({
        where: { id: input.cardId, deck: { userId } },
        include: { progress: true },
      });
      if (!card) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Card not found" });
      }

      // Run LLM evaluation
      const evaluation = await evaluateCardResponse({
        kanji: card.kanji,
        expectedReading: card.reading,
        expectedMeaning: card.meaning,
        userReading: input.readingInput,
        userMeaning: input.meaningInput,
        userSentence: input.sentenceInput,
      });

      // Calculate new schedule
      const currentState = (card.progress?.state ?? "NEW") as CardState;
      const schedule = calculateSchedule({
        currentState,
        currentEaseFactor: card.progress?.easeFactor ?? 2.5,
        currentIntervalDays: card.progress?.intervalDays ?? 0,
        readingScore: evaluation.readingScore,
        meaningScore: evaluation.meaningScore,
        productionScore: evaluation.productionScore,
        responseTimeMs: input.responseTimeMs,
        reviewCount: card.progress?.reviewCount ?? 0,
      });

      // Log the review
      await ctx.db.reviewLog.create({
        data: {
          sessionId: input.sessionId,
          cardId: input.cardId,
          responseType: input.sentenceInput ? "SENTENCE" : "READING",
          userResponse: JSON.stringify({
            reading: input.readingInput,
            meaning: input.meaningInput,
            sentence: input.sentenceInput,
          }),
          llmEvaluation: JSON.parse(JSON.stringify(evaluation)),
          score: Math.round(
            (evaluation.readingScore + evaluation.meaningScore + evaluation.productionScore) / 3
          ),
          responseTimeMs: input.responseTimeMs,
        },
      });

      // Compute composite mastery as Float 0.0–1.0
      const compositeMastery =
        (evaluation.readingScore * 0.3 +
          evaluation.meaningScore * 0.3 +
          evaluation.productionScore * 0.25 +
          (input.responseTimeMs < 5000 ? 15 : input.responseTimeMs < 10000 ? 10 : 5)) /
        100;

      // Upsert card progress
      await ctx.db.cardProgress.upsert({
        where: { cardId: input.cardId },
        create: {
          cardId: input.cardId,
          userId,
          state: schedule.newState as CardState,
          easeFactor: schedule.newEaseFactor,
          intervalDays: schedule.newInterval,
          nextReviewAt: new Date(Date.now() + schedule.newInterval * 86400000),
          reviewCount: 1,
          totalReviews: 1,
          llmMasteryScore: compositeMastery,
          readingAccuracy: evaluation.readingScore,
          meaningAccuracy: evaluation.meaningScore,
          productionScore: evaluation.productionScore,
          avgResponseMs: input.responseTimeMs,
          errorPatterns: evaluation.confusionPattern
            ? [evaluation.confusionPattern]
            : [],
          lastReviewedAt: new Date(),
        },
        update: {
          state: schedule.newState as CardState,
          easeFactor: schedule.newEaseFactor,
          intervalDays: schedule.newInterval,
          nextReviewAt: new Date(Date.now() + schedule.newInterval * 86400000),
          reviewCount: { increment: 1 },
          totalReviews: { increment: 1 },
          llmMasteryScore: compositeMastery,
          readingAccuracy: evaluation.readingScore,
          meaningAccuracy: evaluation.meaningScore,
          productionScore: evaluation.productionScore,
          avgResponseMs: Math.round(
            ((card.progress?.avgResponseMs ?? 0) + input.responseTimeMs) / 2
          ),
          lastReviewedAt: new Date(),
        },
      });

      return {
        cardId: input.cardId,
        evaluation,
        compositeScore: Math.round(compositeMastery * 100),
        newState: schedule.newState,
        newInterval: schedule.newInterval,
        nextReviewAt: new Date(
          Date.now() + schedule.newInterval * 86400000
        ).toISOString(),
      };
    }),

  /** Rate a card with Anki-style Again/Hard/Good/Easy */
  rateCard: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
        cardId: z.string(),
        rating: z.enum(["again", "hard", "good", "easy"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Verify session ownership
      const session = await ctx.db.reviewSession.findFirst({
        where: { id: input.sessionId, userId },
      });
      if (!session) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
      }

      // Get the card with progress
      const card = await ctx.db.card.findFirst({
        where: { id: input.cardId, deck: { userId } },
        include: { progress: true },
      });
      if (!card) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Card not found" });
      }

      const currentState = (card.progress?.state ?? "NEW") as CardState;

      // Calculate new schedule from rating
      const schedule = calculateScheduleFromRating({
        rating: input.rating as AnkiRating,
        currentState,
        currentEaseFactor: card.progress?.easeFactor ?? 2.5,
        currentIntervalDays: card.progress?.intervalDays ?? 0,
        reviewCount: card.progress?.reviewCount ?? 0,
      });

      // Map rating to a score for ReviewLog compatibility
      const ratingScoreMap = { again: 1, hard: 2, good: 3, easy: 5 } as const;

      // Log the review
      await ctx.db.reviewLog.create({
        data: {
          sessionId: input.sessionId,
          cardId: input.cardId,
          responseType: "RATING" as ResponseType,
          userResponse: input.rating,
          llmEvaluation: { rating: input.rating },
          score: ratingScoreMap[input.rating as AnkiRating],
          responseTimeMs: 0,
        },
      });

      // Upsert card progress
      const masteryFloat = schedule.masteryScore / 100;
      await ctx.db.cardProgress.upsert({
        where: { cardId: input.cardId },
        create: {
          cardId: input.cardId,
          userId,
          state: schedule.newState as CardState,
          easeFactor: schedule.newEaseFactor,
          intervalDays: schedule.newInterval >= 1 ? schedule.newInterval : 0,
          nextReviewAt: schedule.nextReviewAt,
          reviewCount: 1,
          totalReviews: 1,
          llmMasteryScore: masteryFloat,
          lastReviewedAt: new Date(),
        },
        update: {
          state: schedule.newState as CardState,
          easeFactor: schedule.newEaseFactor,
          intervalDays: schedule.newInterval >= 1 ? schedule.newInterval : 0,
          nextReviewAt: schedule.nextReviewAt,
          reviewCount: { increment: 1 },
          totalReviews: { increment: 1 },
          llmMasteryScore: masteryFloat,
          lastReviewedAt: new Date(),
        },
      });

      return {
        cardId: input.cardId,
        rating: input.rating,
        newState: schedule.newState,
        newInterval: schedule.newInterval,
        nextReviewAt: schedule.nextReviewAt.toISOString(),
        masteryScore: schedule.masteryScore,
      };
    }),

  /** End a review session and return summary */
  endSession: protectedProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const session = await ctx.db.reviewSession.findFirst({
        where: { id: input.sessionId, userId },
        include: { reviewLogs: true },
      });

      if (!session) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
      }

      const totalCards = session.reviewLogs.length;
      const avgScore =
        totalCards > 0
          ? session.reviewLogs.reduce((sum, l) => sum + l.score, 0) / totalCards
          : 0;

      // Update session
      await ctx.db.reviewSession.update({
        where: { id: input.sessionId },
        data: {
          endedAt: new Date(),
          cardsReviewed: totalCards,
          accuracyRate: avgScore / 100,
        },
      });

      // Update daily stats
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      await ctx.db.dailyStats.upsert({
        where: {
          userId_date: { userId, date: today },
        },
        create: {
          userId,
          date: today,
          cardsReviewed: totalCards,
        },
        update: {
          cardsReviewed: { increment: totalCards },
        },
      });

      // Gather confusion patterns from this session
      const confusionPatterns = session.reviewLogs
        .map((l) => {
          const eval_ = l.llmEvaluation as Record<string, unknown>;
          return eval_?.confusionPattern as string | null;
        })
        .filter((p): p is string => p !== null);

      const durationSeconds = session.endedAt
        ? Math.round(
            (new Date().getTime() - session.startedAt.getTime()) / 1000
          )
        : 0;

      return {
        sessionId: input.sessionId,
        totalCards,
        averageScore: Math.round(avgScore),
        accuracyRate: avgScore / 100,
        cardsPromoted: 0, // Would need to track state changes for this
        cardsDemoted: 0,
        confusionPatterns,
        duration: durationSeconds,
      };
    }),
});
