"use client";

import { parseFurigana } from "@/lib/furigana-parser";

interface FuriganaTextProps {
  text: string;
  className?: string;
}

/**
 * Renders Japanese text with furigana ruby annotations.
 * Parses "kanji[reading]" notation inline within text.
 * Falls back to plain text for segments without annotations.
 */
export function FuriganaText({ text, className }: FuriganaTextProps) {
  const parts = parseFurigana(text);

  return (
    <span className={className}>
      {parts.map((part, i) =>
        part.reading ? (
          <ruby key={i} className="group">
            {part.text}
            <rp>(</rp>
            <rt className="text-[0.6em] font-normal opacity-70 group-hover:opacity-100">
              {part.reading}
            </rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </span>
  );
}
