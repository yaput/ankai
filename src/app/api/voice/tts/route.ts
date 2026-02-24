import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { synthesizeSpeech } from "@/server/services/text-to-speech";
import { z } from "zod";

const ttsSchema = z.object({
  text: z.string().min(1).max(2000),
  tier: z.number().int().min(1).max(5).optional(),
});

/**
 * POST /api/voice/tts
 * Generates Japanese speech audio from text using OpenAI TTS.
 * Returns audio/mpeg binary.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = ttsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    // Map conversation tier (1-5) to speech speed: lower tiers → slower
    const tier = parsed.data.tier ?? 1;
    const speed = 0.7 + tier * 0.1; // Tier 1 → 0.8, Tier 5 → 1.2

    const audioBuffer = await synthesizeSpeech(parsed.data.text, { speed });
    const audioBytes = new Uint8Array(audioBuffer);

    return new Response(audioBytes, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": audioBytes.byteLength.toString(),
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch (error) {
    console.error("TTS error:", error);
    return NextResponse.json(
      { error: "Speech synthesis failed" },
      { status: 500 },
    );
  }
}
