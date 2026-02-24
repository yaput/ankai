import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../init";
import {
  getVocabularyStats,
  getConversationWeakWords,
} from "@/server/services/vocabulary-manager";

export const progressRouter = createTRPCRouter({
  /** Dashboard overview stats */
  getDashboard: protectedProcedure
    .input(z.object({ deckId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [vocabStats, weakWords, recentSessions, streak] =
        await Promise.all([
          getVocabularyStats(userId, input.deckId),
          getConversationWeakWords(userId, 10),
          ctx.db.reviewSession.findMany({
            where: { userId, endedAt: { not: null } },
            orderBy: { startedAt: "desc" },
            take: 7,
            select: {
              id: true,
              startedAt: true,
              endedAt: true,
              cardsReviewed: true,
              accuracyRate: true,
            },
          }),
          getStreak(ctx.db, userId),
        ]);

      // Due cards count
      const dueCount = await ctx.db.card.count({
        where: {
          deck: { userId },
          ...(input.deckId ? { deckId: input.deckId } : {}),
          OR: [
            {
              progress: {
                userId,
                nextReviewAt: { lte: new Date() },
                state: { not: "MASTERED" },
              },
            },
            { progress: null },
          ],
        },
      });

      return {
        vocabStats,
        weakWords,
        recentSessions,
        dueCount,
        streak,
      };
    }),

  /** Get daily stats for a date range (heatmap) */
  getDailyStats: protectedProcedure
    .input(
      z.object({
        startDate: z.string().datetime(),
        endDate: z.string().datetime(),
      })
    )
    .query(async ({ ctx, input }) => {
      const stats = await ctx.db.dailyStats.findMany({
        where: {
          userId: ctx.session.user.id,
          date: {
            gte: new Date(input.startDate),
            lte: new Date(input.endDate),
          },
        },
        orderBy: { date: "asc" },
      });

      return stats.map((s) => ({
        date: s.date.toISOString().split("T")[0],
        cardsReviewed: s.cardsReviewed,
        cardsMastered: s.cardsMastered,
        conversationMinutes: s.conversationMinutes,
        streakCount: s.streakCount,
      }));
    }),

  /** Get review history for a specific card */
  getCardHistory: protectedProcedure
    .input(z.object({ cardId: z.string() }))
    .query(async ({ ctx, input }) => {
      const logs = await ctx.db.reviewLog.findMany({
        where: {
          cardId: input.cardId,
          session: { userId: ctx.session.user.id },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          score: true,
          responseTimeMs: true,
          llmEvaluation: true,
          createdAt: true,
        },
      });

      return logs.map((l) => ({
        id: l.id,
        score: l.score,
        responseTimeMs: l.responseTimeMs,
        evaluation: l.llmEvaluation,
        date: l.createdAt.toISOString(),
      }));
    }),

  /** Get conversation session history */
  getConversationHistory: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(50).default(10),
      })
    )
    .query(async ({ ctx, input }) => {
      const [sessions, total] = await Promise.all([
        ctx.db.conversationSession.findMany({
          where: { userId: ctx.session.user.id },
          orderBy: { startedAt: "desc" },
          skip: (input.page - 1) * input.pageSize,
          take: input.pageSize,
          include: {
            _count: { select: { messages: true, vocabUsages: true } },
          },
        }),
        ctx.db.conversationSession.count({
          where: { userId: ctx.session.user.id },
        }),
      ]);

      return {
        sessions: sessions.map((s) => ({
          id: s.id,
          scenario: s.scenario,
          tier: s.difficultyTier,
          startedAt: s.startedAt.toISOString(),
          endedAt: s.endedAt?.toISOString() ?? null,
          messageCount: s._count.messages,
          vocabUsageCount: s._count.vocabUsages,
        })),
        total,
        page: input.page,
        pageSize: input.pageSize,
        totalPages: Math.ceil(total / input.pageSize),
      };
    }),
  /** Conversation practice summary for dashboard */
  getConversationSummary: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const [sessions, uniqueVocab] = await Promise.all([
      ctx.db.conversationSession.findMany({
        where: { userId },
        orderBy: { startedAt: "desc" },
        take: 5,
        include: {
          _count: { select: { messages: true, vocabUsages: true } },
        },
      }),
      ctx.db.conversationVocabUsage.groupBy({
        by: ["cardId"],
        where: { conversationSession: { userId } },
      }),
    ]);

    // Calculate total minutes across all sessions
    const allSessions = await ctx.db.conversationSession.findMany({
      where: { userId, endedAt: { not: null } },
      select: { startedAt: true, endedAt: true },
    });

    const totalMinutes = allSessions.reduce((sum, s) => {
      if (!s.endedAt) return sum;
      return sum + Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 60_000);
    }, 0);

    return {
      totalSessions: allSessions.length,
      totalMinutes,
      uniqueVocabUsed: uniqueVocab.length,
      recentSessions: sessions.map((s) => ({
        id: s.id,
        scenario: s.scenario,
        date: s.startedAt.toISOString(),
        messageCount: s._count.messages,
        durationMinutes: s.endedAt
          ? Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 60_000)
          : 0,
        vocabUsed: s._count.vocabUsages,
        tier: s.difficultyTier,
      })),
    };
  }),
});

/** Calculate the user's current study streak */
async function getStreak(
  db: typeof import("@/server/db").db,
  userId: string
): Promise<number> {
  const stats = await db.dailyStats.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: 365,
    select: { date: true, cardsReviewed: true, conversationMinutes: true },
  });

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < stats.length; i++) {
    const statDate = new Date(stats[i].date);
    statDate.setHours(0, 0, 0, 0);

    const expectedDate = new Date(today);
    expectedDate.setDate(expectedDate.getDate() - i);

    if (statDate.getTime() !== expectedDate.getTime()) break;
    if (stats[i].cardsReviewed === 0 && stats[i].conversationMinutes === 0)
      break;

    streak++;
  }

  return streak;
}
