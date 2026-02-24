import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../init";
import { TRPCError } from "@trpc/server";
import type { Prisma } from "@prisma/client";

export const cardsRouter = createTRPCRouter({
  /** List cards with filters, pagination, and progress data */
  list: protectedProcedure
    .input(
      z.object({
        deckId: z.string().optional(),
        search: z.string().optional(),
        state: z.enum(["NEW", "LEARNING", "REVIEW", "MASTERED"]).optional(),
        tags: z.array(z.string()).optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(100).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Build AND conditions to avoid conflicting OR keys at root level
      const andConditions: Prisma.CardWhereInput[] = [];

      if (input.search) {
        andConditions.push({
          OR: [
            { kanji: { contains: input.search, mode: "insensitive" } },
            { reading: { contains: input.search, mode: "insensitive" } },
            { meaning: { contains: input.search, mode: "insensitive" } },
          ],
        });
      }

      if (input.state) {
        // "NEW" must also match cards with no CardProgress record (never seen)
        if (input.state === "NEW") {
          andConditions.push({
            OR: [{ progress: { state: "NEW" } }, { progress: null }],
          });
        } else {
          andConditions.push({ progress: { state: input.state } });
        }
      }

      if (input.tags?.length) {
        andConditions.push({ tags: { hasSome: input.tags } });
      }

      const where: Prisma.CardWhereInput = {
        deck: { userId },
        ...(input.deckId ? { deckId: input.deckId } : {}),
        ...(andConditions.length > 0 ? { AND: andConditions } : {}),
      };

      const [cards, total] = await Promise.all([
        ctx.db.card.findMany({
          where,
          include: { progress: true },
          orderBy: { sortOrder: "asc" },
          skip: (input.page - 1) * input.pageSize,
          take: input.pageSize,
        }),
        ctx.db.card.count({ where }),
      ]);

      return {
        cards,
        total,
        page: input.page,
        pageSize: input.pageSize,
        totalPages: Math.ceil(total / input.pageSize),
      };
    }),

  /** Get a single card with progress */
  getById: protectedProcedure
    .input(z.object({ cardId: z.string() }))
    .query(async ({ ctx, input }) => {
      const card = await ctx.db.card.findFirst({
        where: {
          id: input.cardId,
          deck: { userId: ctx.session.user.id },
        },
        include: { progress: true },
      });

      if (!card) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Card not found" });
      }

      return card;
    }),

  /** Get all unique tags across user's decks */
  getTags: protectedProcedure
    .input(z.object({ deckId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const cards = await ctx.db.card.findMany({
        where: {
          deck: { userId: ctx.session.user.id },
          ...(input.deckId ? { deckId: input.deckId } : {}),
        },
        select: { tags: true },
      });

      const tagSet = new Set<string>();
      for (const card of cards) {
        for (const tag of card.tags) {
          tagSet.add(tag);
        }
      }

      return Array.from(tagSet).sort();
    }),

  /** Get card counts by state for a deck or all decks */
  getStateCounts: protectedProcedure
    .input(z.object({ deckId: z.string().optional() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const deckFilter = input.deckId ? { card: { deckId: input.deckId } } : {};

      const counts = await ctx.db.cardProgress.groupBy({
        by: ["state"],
        where: {
          userId,
          ...deckFilter,
        },
        _count: { state: true },
      });

      const totalCards = await ctx.db.card.count({
        where: {
          deck: { userId },
          ...(input.deckId ? { deckId: input.deckId } : {}),
        },
      });

      const progressCount = counts.reduce((acc, c) => acc + c._count.state, 0);

      return {
        NEW: totalCards - progressCount + (counts.find((c) => c.state === "NEW")?._count.state ?? 0),
        LEARNING: counts.find((c) => c.state === "LEARNING")?._count.state ?? 0,
        REVIEW: counts.find((c) => c.state === "REVIEW")?._count.state ?? 0,
        MASTERED: counts.find((c) => c.state === "MASTERED")?._count.state ?? 0,
        total: totalCards,
      };
    }),
});
