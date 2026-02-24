import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { transcribeJapaneseAudio } from "@/server/services/speech-to-text";

/**
 * POST /api/voice/stt
 * Transcribes audio to Japanese text using Whisper.
 * Accepts multipart/form-data with an 'audio' file field.
 */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio");

    if (!audioFile || !(audioFile instanceof Blob)) {
      return NextResponse.json(
        { error: "Missing audio file" },
        { status: 400 },
      );
    }

    // Convert to File-like for Whisper API
    const buffer = Buffer.from(await audioFile.arrayBuffer());
    const vocabHint = formData.get("vocabHint") as string | null;
    const expectedVocab = vocabHint ? vocabHint.split(",").map((v) => v.trim()) : undefined;

    const result = await transcribeJapaneseAudio(buffer, "audio.webm", expectedVocab);

    return NextResponse.json(result);
  } catch (error) {
    console.error("STT error:", error);
    return NextResponse.json(
      { error: "Transcription failed" },
      { status: 500 },
    );
  }
}
