"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeX, Pause, RotateCcw } from "lucide-react";

interface AudioPlayerProps {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onReplay: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Minimal audio player for TTS playback of assistant responses.
 * Compact inline design for embedding in chat bubbles or standalone use.
 */
export function AudioPlayer({
  isPlaying,
  currentTime,
  duration,
  onPlay,
  onPause,
  onStop,
  onReplay,
  disabled = false,
  className,
}: AudioPlayerProps) {
  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2",
        className,
      )}
    >
      {/* Play/Pause toggle */}
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={isPlaying ? onPause : onPlay}
        disabled={disabled}
      >
        {isPlaying ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Volume2 className="h-4 w-4" />
        )}
      </Button>

      {/* Progress bar */}
      <div className="flex-1">
        <div className="h-1.5 rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Time display */}
      <span className="min-w-[3rem] text-right text-xs tabular-nums text-muted-foreground">
        {formatTime(currentTime)}/{formatTime(duration)}
      </span>

      {/* Replay */}
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={onReplay}
        disabled={disabled || isPlaying}
        title="Replay"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </Button>

      {/* Stop */}
      {isPlaying && (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={onStop}
          title="Stop"
        >
          <VolumeX className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
