/**
 * Furigana parser — converts bracketed kanji[reading] notation
 * to structured segments for rendering <ruby> tags.
 *
 * Input:  "私[わたし]は食べ物[たべもの]が好き[すき]です"
 * Output: [
 *   { text: "私", reading: "わたし" },
 *   { text: "は", reading: null },
 *   { text: "食べ物", reading: "たべもの" },
 *   { text: "が", reading: null },
 *   { text: "好き", reading: "すき" },
 *   { text: "です", reading: null },
 * ]
 */

export interface FuriganaSegment {
  text: string;
  reading: string | null;
}

/** Parse bracketed furigana notation into segments */
export function parseFurigana(input: string): FuriganaSegment[] {
  const segments: FuriganaSegment[] = [];
  // Match: kanji[reading] or plain text
  const regex = /([^\[\]]+)\[([^\]]+)\]|([^\[\]]+)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match[1] && match[2]) {
      // Kanji with reading
      segments.push({ text: match[1], reading: match[2] });
    } else if (match[3]) {
      // Plain text without reading
      segments.push({ text: match[3], reading: null });
    }
  }

  return segments;
}

/** Convert furigana segments back to plain text (no readings) */
export function furiganaToPlainText(segments: FuriganaSegment[]): string {
  return segments.map((s) => s.text).join("");
}

/** Convert furigana segments to reading-only text (all hiragana) */
export function furiganaToReading(segments: FuriganaSegment[]): string {
  return segments.map((s) => s.reading ?? s.text).join("");
}
