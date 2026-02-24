import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../init";

const updateSettingsSchema = z.object({
  sessionSize: z.number().int().min(5).max(100).optional(),
  dailyGoal: z.number().int().min(10).max(500).optional(),
  autoPlayAudio: z.boolean().optional(),
  showFurigana: z.boolean().optional(),
});

export const settingsRouter = createTRPCRouter({
  /** Get current user settings (creates defaults if missing) */
  get: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const settings = await ctx.db.userSettings.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });

    return settings;
  }),

  /** Update user settings */
  update: protectedProcedure
    .input(updateSettingsSchema)
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const settings = await ctx.db.userSettings.upsert({
        where: { userId },
        update: input,
        create: { userId, ...input },
      });

      return settings;
    }),

  /** Export all user data as JSON */
  exportData: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const [user, decks, cardProgresses, reviewSessions, conversationSessions, dailyStats] =
      await Promise.all([
        ctx.db.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            email: true,
            name: true,
            createdAt: true,
          },
        }),
        ctx.db.deck.findMany({
          where: { userId },
          include: {
            cards: {
              select: {
                id: true,
                kanji: true,
                reading: true,
                meaning: true,
                exampleSentence: true,
              },
            },
          },
        }),
        ctx.db.cardProgress.findMany({
          where: { userId },
          select: {
            cardId: true,
            state: true,
            reviewCount: true,
            totalReviews: true,
            llmMasteryScore: true,
            readingAccuracy: true,
            meaningAccuracy: true,
            nextReviewAt: true,
          },
        }),
        ctx.db.reviewSession.findMany({
          where: { userId },
          select: {
            id: true,
            startedAt: true,
            endedAt: true,
            cardsReviewed: true,
            accuracyRate: true,
          },
          orderBy: { startedAt: "desc" },
        }),
        ctx.db.conversationSession.findMany({
          where: { userId },
          select: {
            id: true,
            scenario: true,
            difficultyTier: true,
            startedAt: true,
            endedAt: true,
            messages: {
              select: {
                role: true,
                contentText: true,
                createdAt: true,
              },
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { startedAt: "desc" },
        }),
        ctx.db.dailyStats.findMany({
          where: { userId },
          orderBy: { date: "desc" },
        }),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      user,
      decks,
      cardProgresses,
      reviewSessions,
      conversationSessions,
      dailyStats,
    };
  }),

  /** Delete user account and all associated data */
  deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    // Prisma cascading deletes will handle related records
    await ctx.db.user.delete({ where: { id: userId } });

    return { success: true };
  }),
});
