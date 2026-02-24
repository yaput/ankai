"use client";

import { useCallback } from "react";
import { Input } from "@/components/ui/input";

interface MeaningInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * Input field for the English meaning of a card.
 */
export function MeaningInput({
  value,
  onChange,
  onSubmit,
  placeholder = "Type the English meaning...",
  disabled = false,
}: MeaningInputProps) {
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
        Meaning (English)
      </label>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        className="text-lg"
        autoComplete="off"
      />
    </div>
  );
}
