"use client";

import { useCallback } from "react";
import { Input } from "@/components/ui/input";

interface SentenceInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Optional input for the user to produce a sentence using the target word.
 * This tests production ability.
 */
export function SentenceInput({
  value,
  onChange,
  onSubmit,
  placeholder = "Write a sentence using this word (optional)...",
  disabled = false,
}: SentenceInputProps) {
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && e.ctrlKey && onSubmit) {
        e.preventDefault();
        onSubmit();
      }
    },
    [onSubmit]
  );

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-muted-foreground">
        Sentence (optional, Ctrl+Enter to submit)
      </label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        className="font-japanese text-base"
        spellCheck={false}
        autoComplete="off"
      />
    </div>
  );
}
