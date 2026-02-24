"use client";

import { useCallback } from "react";
import { trpc } from "@/lib/trpc/client";
import { useConversationStore } from "@/stores/conversation-store";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { useAudioPlayback } from "@/hooks/use-audio-playback";
import { ChatInterface } from "@/components/conversation/chat-interface";
import { ScenarioSelector } from "@/components/conversation/scenario-selector";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/shared/loading-states";
import { ArrowLeft, StopCircle } from "lucide-react";
import type { ConversationMessage, AvailableScenario } from "@/types/conversation";

export default function ConversationPage() {
  const store = useConversationStore();
  const recorder = useVoiceRecorder({
    maxDurationMs: 30000,
    onRecordingComplete: handleRecordingComplete,
  });
  const audio = useAudioPlayback();

  /**
   * Fetch TTS for Japanese text and play it immediately.
   * Strips the "EN: ..." translation line before sending to TTS.
   */
  const speakText = useCallback(
    async (text: string) => {
      try {
        // Strip English translation line ("EN: ...") so only Japanese is spoken
        const japaneseOnly = text
          .split("\n")
          .filter((line) => !line.startsWith("EN:"))
          .join("\n")
          .replace(/<!--VOCAB:.*?-->/g, "")
          .trim();

        if (!japaneseOnly) return;

        store.setSpeaking(true);
        const res = await fetch("/api/voice/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: japaneseOnly,
            tier: store.tier,
          }),
        });

        if (!res.ok) throw new Error(`TTS failed: ${res.status}`);

        const arrayBuffer = await res.arrayBuffer();
        // playFromBuffer resolves when play() starts; audio hook tracks isPlaying state
        await audio.playFromBuffer(arrayBuffer, "audio/mpeg");
      } catch (err) {
        console.error("TTS auto-play failed:", err);
      } finally {
        // Reset speaking flag — actual isPlaying state is managed by the audio hook
        store.setSpeaking(false);
      }
    },
    [store, audio],
  );

  const scenarios = trpc.conversation.getAvailableScenarios.useQuery({});
  const startConversation = trpc.conversation.start.useMutation();
  const sendMessageMutation = trpc.conversation.sendMessage.useMutation();
  const endConversation = trpc.conversation.end.useMutation();

  // Derive user's current tier and mastered card count from the first scenario
  const currentTier = scenarios.data?.[0]?.tier
    ? Math.max(
        ...scenarios.data
          .filter((s) => s.isUnlocked)
          .map((s) => s.tier),
        1,
      )
    : 1;
  const masteredCards = scenarios.data?.[0]?.userCards ?? 0;

  async function handleRecordingComplete(blob: Blob) {
    store.setProcessing(true);
    try {
      const formData = new FormData();
      formData.append("audio", blob, "recording.webm");

      // Provide vocab hint from recently used words for better Whisper accuracy
      if (store.vocabUsed.length > 0) {
        const hint = store.vocabUsed.map((v) => v.word).join(",");
        formData.append("vocabHint", hint);
      }

      const res = await fetch("/api/voice/stt", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error(`STT failed: ${res.status}`);
      }

      const result = await res.json() as { text: string; confidence: number };

      if (result.text) {
        store.setInputText(result.text);
      }
    } catch (err) {
      console.error("Failed to process recording:", err);
    } finally {
      store.setProcessing(false);
    }
  }

  const handleSelectScenario = useCallback(
    async (scenario: AvailableScenario) => {
      try {
        const result = await startConversation.mutateAsync({
          scenario: scenario.scenario,
          tier: scenario.tier,
        });

        store.startSession(result.sessionId, scenario.displayName, scenario.tier);

        // Add the opening message from the assistant and auto-play TTS
        if (result.message) {
          store.addMessage({
            id: result.message.id,
            role: "assistant",
            contentText: result.message.contentText,
            createdAt: result.message.createdAt,
          });
          // Auto-play the assistant's opening message
          void speakText(result.message.contentText);
        }
      } catch (err) {
        console.error("Failed to start conversation:", err);
      }
    },
    [startConversation, store, speakText],
  );

  const handleSendMessage = useCallback(async () => {
    if (!store.sessionId || !store.inputText.trim()) return;

    const text = store.inputText.trim();

    const userMessage: ConversationMessage = {
      id: crypto.randomUUID(),
      role: "user",
      contentText: text,
      createdAt: new Date().toISOString(),
    };

    store.addMessage(userMessage);
    store.setInputText("");
    store.setProcessing(true);

    try {
      const result = await sendMessageMutation.mutateAsync({
        sessionId: store.sessionId,
        text,
      });

      const assistantMessage: ConversationMessage = {
        id: result.assistantMessage.id,
        role: "assistant",
        contentText: result.assistantMessage.contentText,
        createdAt: result.assistantMessage.createdAt,
      };

      store.addMessage(assistantMessage);

      // Auto-play the assistant's response
      void speakText(result.assistantMessage.contentText);

      // Track vocab usage
      if (result.vocabUsed.length > 0) {
        store.addVocabUsage(result.vocabUsed);
      }
    } catch (err) {
      console.error("Failed to send message:", err);
      store.addMessage({
        id: crypto.randomUUID(),
        role: "assistant",
        contentText: "すみません、エラーが発生しました。もう一度お願いします。",
        createdAt: new Date().toISOString(),
      });
    } finally {
      store.setProcessing(false);
    }
  }, [store, sendMessageMutation, speakText]);

  const handleEndConversation = useCallback(async () => {
    if (!store.sessionId) return;
    try {
      await endConversation.mutateAsync({
        sessionId: store.sessionId,
      });
    } catch (err) {
      console.error("Failed to end conversation:", err);
    }
    store.endSession();
  }, [store, endConversation]);

  const handlePlayAudio = useCallback(
    async (messageId: string) => {
      const msg = store.messages.find((m) => m.id === messageId);
      if (!msg) return;

      // If we already have a cached audio URL, play it
      if (msg.contentAudioUrl) {
        audio.play(msg.contentAudioUrl);
        return;
      }

      // Otherwise, request TTS from the API
      await speakText(msg.contentText);
    },
    [store, audio, speakText],
  );

  // Scenario selection view
  if (!store.sessionId) {
    if (scenarios.isLoading) return <PageLoader />;

    return (
      <div className="mx-auto max-w-4xl space-y-6 p-6">
        <div>
          <h1 className="text-2xl font-bold">Conversation Practice</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a scenario to practice speaking Japanese. Conversations use
            only vocabulary you&apos;ve studied.
          </p>
        </div>

        <ScenarioSelector
          scenarios={scenarios.data ?? []}
          currentTier={currentTier}
          masteredCards={masteredCards}
          onSelect={handleSelectScenario}
        />
      </div>
    );
  }

  // Active conversation view
  return (
    <div className="flex h-full flex-col">
      {/* Conversation header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleEndConversation}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-sm font-semibold">{store.scenario}</h2>
            <p className="text-xs text-muted-foreground">
              {store.messages.length} messages
            </p>
          </div>
        </div>
        <Button
          variant="destructive"
          size="sm"
          onClick={handleEndConversation}
          className="gap-1"
        >
          <StopCircle className="h-4 w-4" />
          End
        </Button>
      </div>

      {/* Chat interface */}
      <ChatInterface
        messages={store.messages}
        inputText={store.inputText}
        onInputChange={store.setInputText}
        onSendMessage={handleSendMessage}
        onStartRecording={recorder.startRecording}
        onStopRecording={recorder.stopRecording}
        onPlayAudio={handlePlayAudio}
        isRecording={recorder.isRecording}
        isProcessing={store.isProcessing}
        isSpeaking={audio.isPlaying}
      />
    </div>
  );
}
