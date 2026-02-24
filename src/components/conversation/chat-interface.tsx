"use client";

import { useRef, useEffect, useState, useCallback, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Send, Mic, Square, Volume2 } from "lucide-react";
import { FuriganaText } from "./furigana-text";
import type { ConversationMessage } from "@/types/conversation";

interface ChatInterfaceProps {
  messages: ConversationMessage[];
  inputText: string;
  onInputChange: (text: string) => void;
  onSendMessage: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onPlayAudio: (messageId: string) => void;
  isRecording: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Full chat interface for conversation practice.
 * Supports text input and voice recording toggle.
 * Messages display Japanese with furigana and optional translations.
 */
export function ChatInterface({
  messages,
  inputText,
  onInputChange,
  onSendMessage,
  onStartRecording,
  onStopRecording,
  onPlayAudio,
  isRecording,
  isProcessing,
  isSpeaking,
  disabled = false,
  className,
}: ChatInterfaceProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [showTranslations, setShowTranslations] = useState(false);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && !e.shiftKey && inputText.trim()) {
        e.preventDefault();
        onSendMessage();
      }
    },
    [inputText, onSendMessage],
  );

  const canSend = inputText.trim().length > 0 && !isProcessing && !disabled;

  return (
    <div className={cn("flex h-full flex-col", className)}>
      {/* Header controls */}
      <div className="flex items-center justify-between border-b px-4 py-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowTranslations((v) => !v)}
        >
          {showTranslations ? "Hide" : "Show"} Translations
        </Button>
        {isProcessing && (
          <Badge variant="secondary" className="animate-pulse">
            Thinking...
          </Badge>
        )}
      </div>

      {/* Message list */}
      <ScrollArea className="flex-1 p-4" ref={scrollRef}>
        <div className="space-y-4">
          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              showTranslation={showTranslations}
              onPlayAudio={() => onPlayAudio(msg.id)}
              isSpeaking={isSpeaking}
            />
          ))}
        </div>
      </ScrollArea>

      {/* Input area */}
      <div className="border-t p-4">
        <div className="flex items-center gap-2">
          {/* Voice recording button */}
          <Button
            variant={isRecording ? "destructive" : "outline"}
            size="icon"
            onClick={isRecording ? onStopRecording : onStartRecording}
            disabled={isProcessing || disabled}
            title={isRecording ? "Stop recording" : "Start voice input"}
          >
            {isRecording ? (
              <Square className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>

          {/* Text input */}
          <Input
            ref={inputRef}
            value={inputText}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isRecording
                ? "Recording... speak in Japanese"
                : "Type in Japanese..."
            }
            disabled={isRecording || isProcessing || disabled}
            className="flex-1"
          />

          {/* Send button */}
          <Button
            size="icon"
            onClick={onSendMessage}
            disabled={!canSend}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  showTranslation,
  onPlayAudio,
  isSpeaking,
}: {
  message: ConversationMessage;
  showTranslation: boolean;
  onPlayAudio: () => void;
  isSpeaking: boolean;
}) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn("flex", isUser ? "justify-end" : "justify-start")}
    >
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-3",
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-muted",
        )}
      >
        {/* Japanese content with furigana */}
        <div className="text-base leading-relaxed">
          <FuriganaText text={message.contentText} />
        </div>

        {/* Audio playback for assistant messages — always shown so user can replay */}
        {!isUser && (
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 h-6 px-2 text-xs"
            onClick={onPlayAudio}
            disabled={isSpeaking}
          >
            <Volume2 className={cn("mr-1 h-3 w-3", isSpeaking && "animate-pulse")} />
            {isSpeaking ? "Playing..." : "Replay"}
          </Button>
        )}

        {/* Pronunciation feedback */}
        {isUser && message.pronunciationFeedback && (
          <div className="mt-2 border-t border-primary-foreground/20 pt-2 text-xs opacity-80">
            <p>Accuracy: {message.pronunciationFeedback.accuracy}%</p>
            {message.pronunciationFeedback.issues.length > 0 && (
              <p>
                Issues:{" "}
                {message.pronunciationFeedback.issues.map((i) => i.suggestion).join(", ")}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
