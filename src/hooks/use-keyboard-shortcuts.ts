"use client";

import { useEffect, useCallback } from "react";

type KeyCombo = string; // e.g. "Enter", "Ctrl+Enter", "Escape", "Space"

interface ShortcutMap {
  [combo: string]: () => void;
}

/**
 * Hook for keyboard shortcuts.
 * Binds key combinations to callbacks. Automatically cleans up on unmount.
 *
 * @param shortcuts - Map of key combos to handler functions
 * @param enabled - Whether shortcuts are currently active (default: true)
 */
export function useKeyboardShortcuts(
  shortcuts: ShortcutMap,
  enabled: boolean = true
) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabled) return;

      // Don't trigger when typing in inputs (unless it's Enter/Escape)
      const target = event.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;

      const combo = buildCombo(event);

      const handler = shortcuts[combo];
      if (!handler) return;

      // Allow Enter and Escape even in inputs, block others
      if (isInput && combo !== "Enter" && combo !== "Escape" && combo !== "Ctrl+Enter") {
        return;
      }

      event.preventDefault();
      handler();
    },
    [shortcuts, enabled]
  );

  useEffect(() => {
    if (!enabled) return;

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown, enabled]);
}

function buildCombo(event: KeyboardEvent): KeyCombo {
  const parts: string[] = [];

  if (event.ctrlKey || event.metaKey) parts.push("Ctrl");
  if (event.shiftKey) parts.push("Shift");
  if (event.altKey) parts.push("Alt");

  // Normalize key names
  const key = event.key === " " ? "Space" : event.key;
  parts.push(key);

  return parts.join("+");
}
