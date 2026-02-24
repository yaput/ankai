"use client";

import { useRef, useState, useCallback, useEffect } from "react";

interface UseAudioPlaybackReturn {
  isPlaying: boolean;
  duration: number;
  currentTime: number;
  play: (src: string) => void;
  playFromBuffer: (buffer: ArrayBuffer, mimeType?: string) => Promise<void>;
  stop: () => void;
  pause: () => void;
  resume: () => void;
}

/**
 * Hook for playing audio (TTS responses, card audio).
 * Supports both URL and ArrayBuffer sources.
 */
export function useAudioPlayback(): UseAudioPlaybackReturn {
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const animationRef = useRef<number | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  const updateTime = useCallback(() => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      if (!audioRef.current.paused) {
        animationRef.current = requestAnimationFrame(updateTime);
      }
    }
  }, []);

  const setupAudio = useCallback(
    (audio: HTMLAudioElement) => {
      // Cleanup previous
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      audioRef.current = audio;

      audio.onloadedmetadata = () => {
        setDuration(audio.duration);
      };

      audio.onplay = () => {
        setIsPlaying(true);
        animationRef.current = requestAnimationFrame(updateTime);
      };

      audio.onpause = () => {
        setIsPlaying(false);
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
      };

      audio.onended = () => {
        setIsPlaying(false);
        setCurrentTime(0);
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
      };
    },
    [updateTime]
  );

  const play = useCallback(
    (src: string) => {
      const el = new Audio(src);
      setupAudio(el);
      el.play().catch((err) => {
        console.warn("Audio play() rejected:", err);
        setIsPlaying(false);
      });
    },
    [setupAudio]
  );

  const playFromBuffer = useCallback(
    async (buffer: ArrayBuffer, mimeType: string = "audio/mpeg"): Promise<void> => {
      const blob = new Blob([buffer], { type: mimeType });
      const url = URL.createObjectURL(blob);

      // setupAudio revokes the previous objectUrlRef, so set the new URL *after* setup
      const el = new Audio();
      setupAudio(el);
      objectUrlRef.current = url;

      el.src = url;
      try {
        await el.play();
      } catch (err) {
        console.warn("Audio play() rejected:", err);
        setIsPlaying(false);
      }
    },
    [setupAudio]
  );

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const resume = useCallback(() => {
    audioRef.current?.play().catch(() => setIsPlaying(false));
  }, []);

  return {
    isPlaying,
    duration,
    currentTime,
    play,
    playFromBuffer,
    stop,
    pause,
    resume,
  };
}
