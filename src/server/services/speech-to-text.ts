import OpenAI from "openai";
import { containsJapanese } from "@/lib/romaji-to-hiragana";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export class SpeechToTextError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "SpeechToTextError";
  }
}

interface TranscriptionResult {
  text: string;
  language: string;
  duration: number;
}

/**
 * Transcribe audio to text using OpenAI Whisper API.
 *
 * Optimized for Japanese language input with hints for better accuracy.
 *
 * @param audioBuffer - Raw audio data (webm, mp3, wav, etc.)
 * @param filename - Original filename with extension (used for format detection)
 * @param prompt - Optional prompt to guide transcription (e.g., expected vocabulary)
 */
export async function transcribeAudio(
  audioBuffer: Buffer,
  filename: string = "audio.webm",
  prompt?: string
): Promise<TranscriptionResult> {
  if (audioBuffer.length === 0) {
    throw new SpeechToTextError("Empty audio buffer", "EMPTY_AUDIO");
  }

  // Whisper has a 25MB limit
  const MAX_SIZE = 25 * 1024 * 1024;
  if (audioBuffer.length > MAX_SIZE) {
    throw new SpeechToTextError(
      `Audio file exceeds 25MB limit (${(audioBuffer.length / 1024 / 1024).toFixed(1)}MB)`,
      "FILE_TOO_LARGE"
    );
  }

  const file = new File([new Uint8Array(audioBuffer)], filename, {
    type: getMimeType(filename),
  });

  const transcription = await openai.audio.transcriptions.create({
    model: "whisper-1",
    file,
    language: "ja",
    response_format: "verbose_json",
    prompt: prompt ?? "Japanese conversation practice. 日本語の会話練習。",
  });

  const text = transcription.text.trim();

  if (!text) {
    throw new SpeechToTextError(
      "No speech detected in audio",
      "NO_SPEECH_DETECTED"
    );
  }

  return {
    text,
    language: transcription.language ?? "ja",
    duration: transcription.duration ?? 0,
  };
}

/**
 * Transcribe audio and validate that the output contains Japanese.
 *
 * Useful for conversation practice where we expect Japanese input.
 */
export async function transcribeJapaneseAudio(
  audioBuffer: Buffer,
  filename: string = "audio.webm",
  expectedVocabulary?: string[]
): Promise<TranscriptionResult & { containsJapanese: boolean }> {
  const prompt = expectedVocabulary
    ? `日本語の会話。語彙: ${expectedVocabulary.slice(0, 30).join("、")}`
    : undefined;

  const result = await transcribeAudio(audioBuffer, filename, prompt);

  return {
    ...result,
    containsJapanese: containsJapanese(result.text),
  };
}

/** Map file extensions to MIME types for the File constructor */
function getMimeType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  const mimeMap: Record<string, string> = {
    webm: "audio/webm",
    mp3: "audio/mpeg",
    mp4: "audio/mp4",
    m4a: "audio/mp4",
    wav: "audio/wav",
    ogg: "audio/ogg",
    flac: "audio/flac",
  };
  return mimeMap[ext ?? ""] ?? "audio/webm";
}
