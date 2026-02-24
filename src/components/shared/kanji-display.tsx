"use client";

import { cn } from "@/lib/utils";
import { parseFurigana, type FuriganaSegment } from "@/lib/furigana-parser";

interface KanjiDisplayProps {
  text: string;
  reading?: string;
  showFurigana?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizeClasses = {
  sm: "text-xl",
  md: "text-3xl",
  lg: "text-5xl",
  xl: "text-7xl",
};

const rubySizeClasses = {
  sm: "text-[0.5rem]",
  md: "text-xs",
  lg: "text-sm",
  xl: "text-base",
};

/**
 * Display Japanese text with optional furigana ruby annotations.
 *
 * Supports the "kanji[reading]" notation from parsed cards
 * as well as plain kanji + reading pairs.
 */
export function KanjiDisplay({
  text,
  reading,
  showFurigana = true,
  size = "lg",
  className,
}: KanjiDisplayProps) {
  // Try to parse furigana notation first
  const segments = parseFurigana(text);
  const hasFurigana = segments.some((s) => s.reading);

  if (hasFurigana && showFurigana) {
    return (
      <span className={cn("font-japanese leading-relaxed", sizeClasses[size], className)}>
        {segments.map((segment, i) => (
          <FuriganaRuby key={i} segment={segment} rubySize={rubySizeClasses[size]} />
        ))}
      </span>
    );
  }

  // Fallback: simple kanji with reading as ruby
  if (reading && showFurigana) {
    return (
      <ruby className={cn("font-japanese leading-relaxed", sizeClasses[size], className)}>
        {text}
        <rp>(</rp>
        <rt className={cn(rubySizeClasses[size], "text-muted-foreground")}>{reading}</rt>
        <rp>)</rp>
      </ruby>
    );
  }

  return (
    <span className={cn("font-japanese leading-relaxed", sizeClasses[size], className)}>
      {text}
    </span>
  );
}

function FuriganaRuby({
  segment,
  rubySize,
}: {
  segment: FuriganaSegment;
  rubySize: string;
}) {
  if (!segment.reading) {
    return <span>{segment.text}</span>;
  }

  return (
    <ruby>
      {segment.text}
      <rp>(</rp>
      <rt className={cn(rubySize, "text-muted-foreground")}>
        {segment.reading}
      </rt>
      <rp>)</rp>
    </ruby>
  );
}
