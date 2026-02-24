"use client";

import { create } from "zustand";
import type {
  ConversationMessage,
  ConversationTier,
  VocabUsage,
} from "@/types/conversation";

interface ConversationStore {
  // Session state
  sessionId: string | null;
  messages: ConversationMessage[];
  scenario: string;
  tier: ConversationTier;
  vocabUsed: VocabUsage[];

  // UI state
  isRecording: boolean;
  isProcessing: boolean;
  isSpeaking: boolean;
  inputText: string;

  // Actions
  startSession: (sessionId: string, scenario: string, tier: ConversationTier) => void;
  addMessage: (message: ConversationMessage) => void;
  addMessages: (messages: ConversationMessage[]) => void;
  addVocabUsage: (usage: VocabUsage[]) => void;
  setRecording: (value: boolean) => void;
  setProcessing: (value: boolean) => void;
  setSpeaking: (value: boolean) => void;
  setInputText: (value: string) => void;
  endSession: () => void;
  reset: () => void;
}

const initialState = {
  sessionId: null,
  messages: [] as ConversationMessage[],
  scenario: "",
  tier: 1 as ConversationTier,
  vocabUsed: [] as VocabUsage[],
  isRecording: false,
  isProcessing: false,
  isSpeaking: false,
  inputText: "",
};

export const useConversationStore = create<ConversationStore>((set) => ({
  ...initialState,

  startSession: (sessionId, scenario, tier) =>
    set({
      ...initialState,
      sessionId,
      scenario,
      tier,
    }),

  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),

  addMessages: (messages) =>
    set((state) => ({
      messages: [...state.messages, ...messages],
    })),

  addVocabUsage: (usage) =>
    set((state) => ({
      vocabUsed: [...state.vocabUsed, ...usage],
    })),

  setRecording: (value) => set({ isRecording: value }),
  setProcessing: (value) => set({ isProcessing: value }),
  setSpeaking: (value) => set({ isSpeaking: value }),
  setInputText: (value) => set({ inputText: value }),

  endSession: () => set({ sessionId: null }),

  reset: () => set(initialState),
}));
