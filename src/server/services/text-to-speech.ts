import OpenAI from "openai";
import { TTS_VOICE } from "@/lib/constants";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export class TextToSpeechError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "TextToSpeechError";
  }
}

type TTSVoice = "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer";

interface TTSOptions {
  voice?: TTSVoice;
  speed?: number;
  responseFormat?: "mp3" | "opus" | "aac" | "flac";
}

/**
 * Synthesize speech from Japanese text using OpenAI TTS API.
 *
 * Returns raw audio as a Buffer for streaming or storage.
 *
 * @param text - Japanese text to synthesize
 * @param options - Voice, speed, and format configuration
 */
export async function synthesizeSpeech(
  text: string,
  options: TTSOptions = {}
): Promise<Buffer> {
  if (!text.trim()) {
    throw new TextToSpeechError("Empty text provided", "EMPTY_TEXT");
  }

  // TTS API has a 4096 character limit
  if (text.length > 4096) {
    throw new TextToSpeechError(
      `Text exceeds 4096 character limit (${text.length} chars)`,
      "TEXT_TOO_LONG"
    );
  }

  const {
    voice = TTS_VOICE as TTSVoice,
    speed = 0.9, // Slightly slower for learners
    responseFormat = "mp3",
  } = options;

  const response = await openai.audio.speech.create({
    model: "tts-1",
    input: text,
    voice,
    speed,
    response_format: responseFormat,
  });

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Synthesize speech and return as a ReadableStream for HTTP streaming.
 *
 * Ideal for API route responses to minimize time-to-first-byte.
 */
export async function synthesizeSpeechStream(
  text: string,
  options: TTSOptions = {}
): Promise<ReadableStream<Uint8Array>> {
  if (!text.trim()) {
    throw new TextToSpeechError("Empty text provided", "EMPTY_TEXT");
  }

  const {
    voice = TTS_VOICE as TTSVoice,
    speed = 0.9,
    responseFormat = "mp3",
  } = options;

  const response = await openai.audio.speech.create({
    model: "tts-1",
    input: text,
    voice,
    speed,
    response_format: responseFormat,
  });

  // The response body is a ReadableStream
  return response.body as unknown as ReadableStream<Uint8Array>;
}

/**
 * Strip English translations and metadata from text before TTS.
 * The AI response often contains "EN: ..." translations that
 * should not be spoken aloud.
 */
export function prepareTextForTTS(text: string): string {
  return text
    .split("\n")
    .filter((line) => !line.startsWith("EN:") && !line.startsWith("en:"))
    .join("\n")
    .trim();
}

/**
 * Get the appropriate speech speed for a conversation tier.
 * Lower tiers speak slower for comprehension.
 */
export function getSpeedForTier(tier: number): number {
  if (tier <= 1) return 0.8;
  if (tier <= 2) return 0.85;
  if (tier <= 3) return 0.9;
  if (tier <= 4) return 0.95;
  return 1.0;
}
