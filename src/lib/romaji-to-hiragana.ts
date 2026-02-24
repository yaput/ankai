/**
 * Romaji-to-Hiragana converter.
 *
 * Supports standard Hepburn romanization, long vowels, double consonants (っ),
 * and common alternate spellings (si → し, ti → ち, tu → つ, hu → ふ).
 */

const ROMAJI_MAP: ReadonlyMap<string, string> = new Map([
  // Vowels
  ["a", "あ"], ["i", "い"], ["u", "う"], ["e", "え"], ["o", "お"],

  // K-row
  ["ka", "か"], ["ki", "き"], ["ku", "く"], ["ke", "け"], ["ko", "こ"],
  ["kya", "きゃ"], ["kyu", "きゅ"], ["kyo", "きょ"],

  // S-row
  ["sa", "さ"], ["si", "し"], ["shi", "し"], ["su", "す"], ["se", "せ"], ["so", "そ"],
  ["sha", "しゃ"], ["shu", "しゅ"], ["sho", "しょ"],
  ["sya", "しゃ"], ["syu", "しゅ"], ["syo", "しょ"],

  // T-row
  ["ta", "た"], ["ti", "ち"], ["chi", "ち"], ["tu", "つ"], ["tsu", "つ"], ["te", "て"], ["to", "と"],
  ["cha", "ちゃ"], ["chu", "ちゅ"], ["cho", "ちょ"],
  ["tya", "ちゃ"], ["tyu", "ちゅ"], ["tyo", "ちょ"],

  // N-row
  ["na", "な"], ["ni", "に"], ["nu", "ぬ"], ["ne", "ね"], ["no", "の"],
  ["nya", "にゃ"], ["nyu", "にゅ"], ["nyo", "にょ"],

  // H-row
  ["ha", "は"], ["hi", "ひ"], ["hu", "ふ"], ["fu", "ふ"], ["he", "へ"], ["ho", "ほ"],
  ["hya", "ひゃ"], ["hyu", "ひゅ"], ["hyo", "ひょ"],

  // M-row
  ["ma", "ま"], ["mi", "み"], ["mu", "む"], ["me", "め"], ["mo", "も"],
  ["mya", "みゃ"], ["myu", "みゅ"], ["myo", "みょ"],

  // Y-row
  ["ya", "や"], ["yu", "ゆ"], ["yo", "よ"],

  // R-row
  ["ra", "ら"], ["ri", "り"], ["ru", "る"], ["re", "れ"], ["ro", "ろ"],
  ["rya", "りゃ"], ["ryu", "りゅ"], ["ryo", "りょ"],

  // W-row
  ["wa", "わ"], ["wi", "ゐ"], ["we", "ゑ"], ["wo", "を"],

  // N (standalone)
  ["nn", "ん"], ["n'", "ん"], ["xn", "ん"],

  // G-row (voiced)
  ["ga", "が"], ["gi", "ぎ"], ["gu", "ぐ"], ["ge", "げ"], ["go", "ご"],
  ["gya", "ぎゃ"], ["gyu", "ぎゅ"], ["gyo", "ぎょ"],

  // Z-row (voiced)
  ["za", "ざ"], ["zi", "じ"], ["ji", "じ"], ["zu", "ず"], ["ze", "ぜ"], ["zo", "ぞ"],
  ["ja", "じゃ"], ["ju", "じゅ"], ["jo", "じょ"],
  ["jya", "じゃ"], ["jyu", "じゅ"], ["jyo", "じょ"],

  // D-row (voiced)
  ["da", "だ"], ["di", "ぢ"], ["du", "づ"], ["de", "で"], ["do", "ど"],
  ["dya", "ぢゃ"], ["dyu", "ぢゅ"], ["dyo", "ぢょ"],

  // B-row (voiced)
  ["ba", "ば"], ["bi", "び"], ["bu", "ぶ"], ["be", "べ"], ["bo", "ぼ"],
  ["bya", "びゃ"], ["byu", "びゅ"], ["byo", "びょ"],

  // P-row (semi-voiced)
  ["pa", "ぱ"], ["pi", "ぴ"], ["pu", "ぷ"], ["pe", "ぺ"], ["po", "ぽ"],
  ["pya", "ぴゃ"], ["pyu", "ぴゅ"], ["pyo", "ぴょ"],

  // Small kana
  ["xa", "ぁ"], ["xi", "ぃ"], ["xu", "ぅ"], ["xe", "ぇ"], ["xo", "ぉ"],
  ["xya", "ゃ"], ["xyu", "ゅ"], ["xyo", "ょ"],
  ["xtu", "っ"], ["xtsu", "っ"],

  // Punctuation
  ["-", "ー"],
]);

/** Consonants that trigger っ when doubled */
const DOUBLE_CONSONANTS = new Set([
  "b", "c", "d", "f", "g", "h", "j", "k", "m", "p", "r", "s", "t", "v", "w", "x", "z",
]);

/**
 * Convert romaji text to hiragana.
 * Already-hiragana/katakana characters pass through unchanged.
 */
export function romajiToHiragana(input: string): string {
  const text = input.toLowerCase();
  let result = "";
  let i = 0;

  while (i < text.length) {
    const char = text[i];

    // Already hiragana/katakana → pass through
    if (isJapaneseChar(char)) {
      result += char;
      i++;
      continue;
    }

    // Check for double consonant → っ
    if (
      i + 1 < text.length &&
      char === text[i + 1] &&
      DOUBLE_CONSONANTS.has(char)
    ) {
      result += "っ";
      i++;
      continue;
    }

    // Handle standalone 'n' before non-vowel or end of string
    if (char === "n" && i + 1 < text.length) {
      const next = text[i + 1];
      if (
        next !== "a" && next !== "i" && next !== "u" &&
        next !== "e" && next !== "o" && next !== "y" &&
        next !== "'" && next !== "n"
      ) {
        // Check it's not part of na/ni/nu/ne/no/nya/nyu/nyo
        result += "ん";
        i++;
        continue;
      }
    }

    // Try longest match first (4, 3, 2, 1 chars)
    let matched = false;
    for (const len of [4, 3, 2, 1]) {
      const chunk = text.slice(i, i + len);
      const hiragana = ROMAJI_MAP.get(chunk);
      if (hiragana) {
        result += hiragana;
        i += len;
        matched = true;
        break;
      }
    }

    // Handle trailing 'n' at end of string
    if (!matched && char === "n" && i === text.length - 1) {
      result += "ん";
      i++;
      continue;
    }

    if (!matched) {
      // Pass through unrecognized characters (spaces, punctuation)
      result += char;
      i++;
    }
  }

  return result;
}

/** Check if a character is in Japanese Unicode ranges */
function isJapaneseChar(char: string): boolean {
  const code = char.charCodeAt(0);
  return (
    (code >= 0x3040 && code <= 0x309f) || // Hiragana
    (code >= 0x30a0 && code <= 0x30ff) || // Katakana
    (code >= 0x4e00 && code <= 0x9faf) || // CJK Unified
    (code >= 0x3400 && code <= 0x4dbf)    // CJK Extension A
  );
}

/** Check if a string is entirely hiragana */
export function isHiragana(text: string): boolean {
  return /^[\u3040-\u309f\u30fc]+$/.test(text);
}

/** Check if a string contains any Japanese characters */
export function containsJapanese(text: string): boolean {
  return /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbf]/.test(text);
}
