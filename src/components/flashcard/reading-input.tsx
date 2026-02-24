"use client";

import { useCallback } from "react";
import { Input } from "@/components/ui/input";
import { romajiToHiragana } from "@/lib/romaji-to-hiragana";

interface ReadingInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  autoConvert?: boolean;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * Input field for reading (hiragana) with automatic romaji→hiragana conversion.
 * User types romaji and it converts to hiragana in real-time.
 */
export function ReadingInput({
  value,
  onChange,
  onSubmit,
  autoConvert = true,
  placeholder = "Type reading in hiragana...",
  disabled = false,
  autoFocus = false,
}: ReadingInputProps) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      if (autoConvert) {
        onChange(romajiToHiragana(raw));
      } else {
        onChange(raw);
      }
    },
    [onChange, autoConvert]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && onSubmit) {
        e.preventDefault();
        onSubmit();
      }
    },
    [onSubmit]
  );

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">
        Reading (ひらがな)
      </label>
      <Input
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        className="font-japanese text-lg"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
      />
    </div>
  );
}
