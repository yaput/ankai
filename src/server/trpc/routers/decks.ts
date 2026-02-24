import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "../init";
import { TRPCError } from "@trpc/server";
import { parseApkgFile } from "@/server/services/apkg-parser";
import { uploadDeckMediaBatch, deleteDeckMedia } from "@/server/services/media-storage";

export const decksRouter = createTRPCRouter({
  /** List user's decks with card counts */
  list: protectedProcedure.query(async ({ ctx }) => {
    const decks = await ctx.db.deck.findMany({
      where: { userId: ctx.session.user.id },
      include: {
        _count: { select: { cards: true } },
      },
      orderBy: { importedAt: "desc" },
    });

    // Attach progress stats per deck
    const decksWithStats = await Promise.all(
      decks.map(async (deck) => {
        const progressCounts = await ctx.db.cardProgress.groupBy({
          by: ["state"],
          where: { card: { deckId: deck.id } },
          _count: { state: true },
        });

        const masteredCount =
          progressCounts.find((c) => c.state === "MASTERED")?._count.state ?? 0;
        const learningCount =
          progressCounts.find((c) => c.state === "LEARNING")?._count.state ?? 0;
        const reviewCount =
          progressCounts.find((c) => c.state === "REVIEW")?._count.state ?? 0;

        return {
          ...deck,
          cardCount: deck._count.cards,
          masteredCount,
          learningCount,
          reviewCount,
        };
      })
    );

    return decksWithStats;
  }),

  /** Get a single deck */
  getById: protectedProcedure
    .input(z.object({ deckId: z.string() }))
    .query(async ({ ctx, input }) => {
      const deck = await ctx.db.deck.findFirst({
        where: {
          id: input.deckId,
          userId: ctx.session.user.id,
        },
        include: { _count: { select: { cards: true } } },
      });

      if (!deck) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Deck not found" });
      }

      return deck;
    }),

  /** Import an .apkg file as a new deck */
  import: protectedProcedure
    .input(
      z.object({
        fileBase64: z.string(),
        fileName: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const nodeBuffer = Buffer.from(input.fileBase64, "base64");
      const arrayBuffer = nodeBuffer.buffer.slice(
        nodeBuffer.byteOffset,
        nodeBuffer.byteOffset + nodeBuffer.byteLength,
      ) as ArrayBuffer;

      // Parse the .apkg file
      const parsed = await parseApkgFile(arrayBuffer);

      // Create deck record
      const deck = await ctx.db.deck.create({
        data: {
          userId,
          name: parsed.deckName,
          sourceFile: input.fileName,
          totalCards: parsed.cards.length,
        },
      });

      // Upload media files
      let mediaMap = new Map<string, string>();
      if (parsed.mediaFiles.size > 0) {
        const mediaArray = Array.from(parsed.mediaFiles.entries()).map(
          ([filename, data]) => ({ filename, data }),
        );
        mediaMap = await uploadDeckMediaBatch(deck.id, mediaArray);
      }

      // Insert cards in batches
      const BATCH_SIZE = 100;
      const errors: string[] = [];

      for (let i = 0; i < parsed.cards.length; i += BATCH_SIZE) {
        const batch = parsed.cards.slice(i, i + BATCH_SIZE);
        try {
          await ctx.db.card.createMany({
            data: batch.map((card) => ({
              deckId: deck.id,
              kanji: card.kanji,
              reading: card.reading,
              meaning: card.meaning,
              exampleSentence: card.exampleSentence,
              exampleTranslation: card.exampleTranslation,
              imageUrl: card.imageFilename
                ? mediaMap.get(card.imageFilename) ?? null
                : null,
              audioUrl: card.audioFilename
                ? mediaMap.get(card.audioFilename) ?? null
                : null,
              tags: card.tags,
              sortOrder: card.sortOrder,
            })),
          });
        } catch (err) {
          errors.push(
            `Failed to insert cards ${i}-${i + batch.length}: ${err instanceof Error ? err.message : "Unknown error"}`
          );
        }
      }

      return {
        deckId: deck.id,
        deckName: deck.name,
        totalCards: parsed.cards.length,
        mediaUploaded: mediaMap.size,
        errors,
      };
    }),

  /** Delete a deck and all its cards + media */
  delete: protectedProcedure
    .input(z.object({ deckId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const deck = await ctx.db.deck.findFirst({
        where: {
          id: input.deckId,
          userId: ctx.session.user.id,
        },
        include: {
          cards: {
            select: { imageUrl: true, audioUrl: true },
          },
        },
      });

      if (!deck) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Deck not found" });
      }

      // Collect media keys for cleanup
      const mediaKeys = deck.cards
        .flatMap((c) => [c.imageUrl, c.audioUrl])
        .filter((url): url is string => url !== null);

      // Delete deck (cascades to cards, progress, etc.)
      await ctx.db.deck.delete({ where: { id: input.deckId } });

      // Cleanup media from S3
      if (mediaKeys.length > 0) {
        try {
          await deleteDeckMedia(input.deckId, mediaKeys);
        } catch {
          // Non-critical: media cleanup failure shouldn't block deck deletion
          console.warn(`Failed to cleanup media for deck ${input.deckId}`);
        }
      }

      return { success: true };
    }),
});
