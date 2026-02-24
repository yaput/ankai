"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Mic, Square, Loader2 } from "lucide-react";

interface VoiceRecorderProps {
  isRecording: boolean;
  isProcessing: boolean;
  duration: number;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
  maxDuration?: number;
  disabled?: boolean;
  className?: string;
}

/**
 * Standalone voice recording button with duration indicator.
 * Can be used outside the chat interface for focused voice practice.
 */
export function VoiceRecorder({
  isRecording,
  isProcessing,
  duration,
  onStart,
  onStop,
  onCancel,
  maxDuration = 30,
  disabled = false,
  className,
}: VoiceRecorderProps) {
  const durationSec = Math.floor(duration / 1000);
  const remaining = maxDuration - durationSec;
  const progressPct = (durationSec / maxDuration) * 100;

  if (isProcessing) {
    return (
      <div className={cn("flex flex-col items-center gap-2", className)}>
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
        <span className="text-xs text-muted-foreground">Processing...</span>
      </div>
    );
  }

  if (isRecording) {
    return (
      <div className={cn("flex flex-col items-center gap-2", className)}>
        {/* Animated recording indicator */}
        <div className="relative">
          {/* Progress ring */}
          <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r="36"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className="text-muted"
            />
            <circle
              cx="40"
              cy="40"
              r="36"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeDasharray={`${2 * Math.PI * 36}`}
              strokeDashoffset={`${2 * Math.PI * 36 * (1 - progressPct / 100)}`}
              className="text-red-500 transition-all duration-1000"
              strokeLinecap="round"
            />
          </svg>

          {/* Stop button centered */}
          <button
            onClick={onStop}
            className="absolute inset-0 flex items-center justify-center"
            aria-label="Stop recording"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500 transition-transform hover:scale-105 active:scale-95">
              <Square className="h-5 w-5 text-white" />
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
          <span className="text-sm font-medium tabular-nums">
            {durationSec}s / {maxDuration}s
          </span>
        </div>

        {remaining <= 5 && remaining > 0 && (
          <span className="text-xs text-yellow-600">
            {remaining}s remaining
          </span>
        )}

        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <Button
        variant="outline"
        size="lg"
        className="h-16 w-16 rounded-full"
        onClick={onStart}
        disabled={disabled}
        aria-label="Start recording"
      >
        <Mic className="h-6 w-6" />
      </Button>
      <span className="text-xs text-muted-foreground">
        Tap to speak
      </span>
    </div>
  );
}
