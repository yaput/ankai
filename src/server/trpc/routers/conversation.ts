import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../init";
import { TRPCError } from "@trpc/server";
import {
  processConversationTurn,
  generateConversationOpening,
} from "@/server/services/llm-conversation";
import {
  getTieredVocabulary,
  recordVocabUsage,
  determineUserTier,
} from "@/server/services/vocabulary-manager";
import { CONVERSATION_TIERS } from "@/types/conversation";
import type { ConversationTier } from "@/types/conversation";

export const conversationRouter = createTRPCRouter({
  /** Get available scenarios based on user's vocabulary progress */
  getAvailableScenarios: protectedProcedure
    .input(z.object({ deckId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const userTier = await determineUserTier(userId, input.deckId);

      const learnedCount = await ctx.db.cardProgress.count({
        where: {
          userId,
          reviewCount: { gt: 0 },
        },
      });

      const scenarios = Object.entries(CONVERSATION_TIERS).flatMap(
        ([tierStr, tierData]) => {
          const tier = Number(tierStr) as ConversationTier;
          return tierData.scenarios.map((scenario) => ({
            tier,
            tierName: tierData.name,
            scenario,
            displayName: formatScenarioName(scenario),
            description: getScenarioDescription(scenario),
            isUnlocked: userTier >= tier,
            requiredCards: tierData.minCards,
            userCards: learnedCount,
          }));
        }
      );

      return scenarios;
    }),

  /** Start a new conversation session */
  start: protectedProcedure
    .input(
      z.object({
        scenario: z.string(),
        tier: z.number().int().min(1).max(5),
        deckId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Verify user tier
      const userTier = await determineUserTier(userId, input.deckId);
      if (userTier < input.tier) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: `You need more vocabulary to access Tier ${input.tier} conversations.`,
        });
      }

      // Get vocabulary whitelist for this tier
      const vocabulary = await getTieredVocabulary(
        userId,
        input.tier,
        input.deckId
      );

      // Create conversation session
      const session = await ctx.db.conversationSession.create({
        data: {
          userId,
          scenario: input.scenario,
          difficultyTier: input.tier,
        },
      });

      // Generate opening message
      const opening = await generateConversationOpening(
        vocabulary,
        input.scenario,
        input.tier
      );

      // Save assistant's opening message
      const message = await ctx.db.message.create({
        data: {
          conversationSessionId: session.id,
          role: "ASSISTANT",
          contentText: opening.assistantMessage,
        },
      });

      // Record vocab usage
      if (opening.vocabUsed.length > 0) {
        await recordVocabUsage(
          session.id,
          opening.vocabUsed.map((v) => ({
            cardId: v.cardId,
            usedCorrectly: v.usedCorrectly,
          }))
        );
      }

      return {
        sessionId: session.id,
        message: {
          id: message.id,
          role: "assistant" as const,
          contentText: opening.assistantMessage,
          createdAt: message.createdAt.toISOString(),
        },
        vocabulary,
      };
    }),

  /** Send a message in an active conversation */
  sendMessage: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
        text: z.string().min(1).max(2000),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Get the conversation session
      const session = await ctx.db.conversationSession.findFirst({
        where: { id: input.sessionId, userId, endedAt: null },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            take: 20, // Last 20 messages for context window
          },
        },
      });

      if (!session) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Conversation session not found or already ended",
        });
      }

      // Save user message
      const userMessage = await ctx.db.message.create({
        data: {
          conversationSessionId: input.sessionId,
          role: "USER",
          contentText: input.text,
        },
      });

      // Get vocabulary for this session's tier
      const vocabulary = await getTieredVocabulary(
        userId,
        session.difficultyTier
      );

      // Build message history for LLM
      const messageHistory = session.messages.map((m) => ({
        role: m.role.toLowerCase() as "user" | "assistant" | "system",
        content: m.contentText,
      }));

      // Process the conversation turn
      const response = await processConversationTurn({
        messages: messageHistory,
        userMessage: input.text,
        vocabulary,
        scenario: session.scenario,
        tier: session.difficultyTier,
      });

      // Save assistant response
      const assistantMessage = await ctx.db.message.create({
        data: {
          conversationSessionId: input.sessionId,
          role: "ASSISTANT",
          contentText: response.assistantMessage,
        },
      });

      // Record vocab usage
      if (response.vocabUsed.length > 0) {
        await recordVocabUsage(
          input.sessionId,
          response.vocabUsed.map((v) => ({
            cardId: v.cardId,
            usedCorrectly: v.usedCorrectly,
          }))
        );
      }

      return {
        userMessage: {
          id: userMessage.id,
          role: "user" as const,
          contentText: input.text,
          createdAt: userMessage.createdAt.toISOString(),
        },
        assistantMessage: {
          id: assistantMessage.id,
          role: "assistant" as const,
          contentText: response.assistantMessage,
          createdAt: assistantMessage.createdAt.toISOString(),
        },
        vocabUsed: response.vocabUsed,
      };
    }),

  /** End a conversation session */
  end: protectedProcedure
    .input(z.object({ sessionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const session = await ctx.db.conversationSession.findFirst({
        where: { id: input.sessionId, userId },
        include: {
          messages: true,
          vocabUsages: true,
        },
      });

      if (!session) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      await ctx.db.conversationSession.update({
        where: { id: input.sessionId },
        data: { endedAt: new Date() },
      });

      const durationMinutes =
        (new Date().getTime() - session.startedAt.getTime()) / 60000;

      // Update daily stats
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      await ctx.db.dailyStats.upsert({
        where: { userId_date: { userId, date: today } },
        create: {
          userId,
          date: today,
          conversationMinutes: durationMinutes,
        },
        update: {
          conversationMinutes: { increment: durationMinutes },
        },
      });

      return {
        sessionId: input.sessionId,
        totalMessages: session.messages.length,
        vocabWordsUsed: new Set(session.vocabUsages.map((v) => v.cardId)).size,
        durationMinutes: Math.round(durationMinutes),
      };
    }),

  /** Get conversation history for a session */
  getMessages: protectedProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ ctx, input }) => {
      const session = await ctx.db.conversationSession.findFirst({
        where: { id: input.sessionId, userId: ctx.session.user.id },
      });

      if (!session) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const messages = await ctx.db.message.findMany({
        where: { conversationSessionId: input.sessionId },
        orderBy: { createdAt: "asc" },
      });

      return messages.map((m) => ({
        id: m.id,
        role: m.role.toLowerCase() as "user" | "assistant" | "system",
        contentText: m.contentText,
        contentAudioUrl: m.contentAudioUrl,
        pronunciationFeedback: m.pronunciationFeedback,
        createdAt: m.createdAt.toISOString(),
      }));
    }),
});

function formatScenarioName(scenario: string): string {
  return scenario
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function getScenarioDescription(scenario: string): string {
  const descriptions: Record<string, string> = {
    "self-introduction": "Introduce yourself and ask about others",
    greetings: "Practice common greetings and polite expressions",
    numbers: "Practice numbers, counting, and quantities",
    time: "Talk about time, dates, and schedules",
    shopping: "Buy items at a store or market",
    restaurant: "Order food and interact at a restaurant",
    directions: "Ask for and give directions",
    weather: "Discuss weather and seasons",
    hobbies: "Talk about your hobbies and interests",
    family: "Describe your family and relationships",
    "making-plans": "Make plans with friends",
    opinions: "Express and discuss opinions",
    experiences: "Share past experiences and memories",
    stories: "Tell and listen to stories",
    discussions: "Have in-depth discussions on topics",
    "open-conversation": "Free-form conversation on any topic",
  };
  return descriptions[scenario] ?? "Practice conversation in this scenario";
}
