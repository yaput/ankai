import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { parseApkgFile } from "@/server/services/apkg-parser";
import { uploadDeckMediaBatch } from "@/server/services/media-storage";

/**
 * POST /api/import
 *
 * Accepts multipart/form-data with a single `file` field (.apkg binary).
 * This avoids the ~33% base64 bloat and JSON body-size limits of tRPC,
 * making it reliable for large decks (100MB+).
 */
export async function POST(req: Request): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data" },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!file || !(file instanceof Blob)) {
    return NextResponse.json(
      { error: "Missing 'file' field in form data" },
      { status: 400 },
    );
  }

  const fileName = file instanceof File ? file.name : "unknown.apkg";

  try {
    // Read binary directly — no base64 conversion
    const arrayBuffer = await file.arrayBuffer();

    // Parse the .apkg file
    console.log(`[import] Parsing .apkg file: ${fileName} (${(arrayBuffer.byteLength / 1024 / 1024).toFixed(1)}MB)`);
    const parsed = await parseApkgFile(arrayBuffer);
    console.log(`[import] Parsed: ${parsed.cards.length} cards, ${parsed.mediaFiles.size} media files, deck="${parsed.deckName}"`);
    if (parsed.cards.length === 0) {
      console.warn("[import] WARNING: 0 cards parsed from file!");
    } else {
      console.log(`[import] Sample card:`, JSON.stringify(parsed.cards[0]));
    }

    // Create deck record
    const deck = await db.deck.create({
      data: {
        userId,
        name: parsed.deckName,
        sourceFile: fileName,
        totalCards: parsed.cards.length,
      },
    });

    // Upload media files to S3/MinIO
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
        await db.card.createMany({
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
          `Failed to insert cards ${i}-${i + batch.length}: ${err instanceof Error ? err.message : "Unknown error"}`,
        );
      }
    }

    return NextResponse.json({
      deckId: deck.id,
      deckName: deck.name,
      totalCards: parsed.cards.length,
      mediaUploaded: mediaMap.size,
      errors,
    });
  } catch (err) {
    console.error("Import failed:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Import failed",
      },
      { status: 500 },
    );
  }
}

/**
 * Route segment config for App Router.
 * Allow long-running imports (up to 5 minutes) and use Node.js runtime.
 */
export const maxDuration = 300;
export const dynamic = "force-dynamic";
