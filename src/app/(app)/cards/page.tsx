"use client";

import { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc/client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PageLoader, EmptyState } from "@/components/shared/loading-states";
import { KanjiDisplay } from "@/components/shared/kanji-display";
import Link from "next/link";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Library,
  Trash2,
  Upload,
  Loader2,
} from "lucide-react";

const PAGE_SIZE = 50;

const stateColors = {
  NEW: "secondary",
  LEARNING: "warning",
  REVIEW: "default",
  MASTERED: "success",
} as const;

export default function CardsPage() {
  const [search, setSearch] = useState("");
  const [selectedState, setSelectedState] = useState<string | undefined>();
  const [selectedDeck, setSelectedDeck] = useState<string | undefined>();
  const [page, setPage] = useState(0);
  const [deletingDeckId, setDeletingDeckId] = useState<string | null>(null);

  const utils = trpc.useUtils();
  const decks = trpc.decks.list.useQuery();
  const deleteDeck = trpc.decks.delete.useMutation({
    onSuccess: () => {
      utils.decks.list.invalidate();
      utils.cards.list.invalidate();
      utils.cards.getStateCounts.invalidate();
      if (selectedDeck === deletingDeckId) {
        setSelectedDeck(undefined);
      }
      setDeletingDeckId(null);
    },
  });

  const cards = trpc.cards.list.useQuery({
    search: search || undefined,
    state: selectedState as "NEW" | "LEARNING" | "REVIEW" | "MASTERED" | undefined,
    deckId: selectedDeck,
    page: page + 1,
    pageSize: PAGE_SIZE,
  });

  const stateCounts = trpc.cards.getStateCounts.useQuery({
    deckId: selectedDeck,
  });

  const handleDeleteDeck = useCallback(
    (deckId: string) => {
      if (deletingDeckId === deckId) {
        // Confirmed — actually delete
        deleteDeck.mutate({ deckId });
      } else {
        // First click — ask confirmation
        setDeletingDeckId(deckId);
      }
    },
    [deletingDeckId, deleteDeck],
  );

  return (
    <div className="flex h-full flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Card Browser</h1>
          <p className="text-sm text-muted-foreground">
            Browse and search your vocabulary cards
          </p>
        </div>
        <Link href="/import">
          <Button variant="outline" className="gap-2">
            <Upload className="h-4 w-4" />
            Import Deck
          </Button>
        </Link>
      </div>

      {/* Deck selector */}
      {decks.data && decks.data.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Decks</h2>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={!selectedDeck ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSelectedDeck(undefined);
                setPage(0);
              }}
              className="gap-1"
            >
              <Library className="h-3.5 w-3.5" />
              All Decks
            </Button>
            {decks.data.map((deck) => (
              <div key={deck.id} className="flex items-center gap-0.5">
                <Button
                  variant={selectedDeck === deck.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setSelectedDeck(deck.id);
                    setPage(0);
                    setDeletingDeckId(null);
                  }}
                  className="gap-1"
                >
                  {deck.name}
                  <Badge variant="secondary" className="ml-1 text-xs">
                    {deck.cardCount}
                  </Badge>
                  {deck.masteredCount > 0 && (
                    <span className="text-xs text-green-600">
                      {deck.masteredCount} mastered
                    </span>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteDeck(deck.id);
                  }}
                  disabled={deleteDeck.isPending}
                >
                  {deleteDeck.isPending && deletingDeckId === deck.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2
                      className={`h-3.5 w-3.5 ${
                        deletingDeckId === deck.id
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    />
                  )}
                </Button>
              </div>
            ))}
          </div>
          {deletingDeckId && (
            <p className="text-xs text-destructive">
              Click the trash icon again to confirm deletion, or click elsewhere to cancel.
            </p>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search kanji, reading, or meaning..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            className="pl-9"
          />
        </div>

        <div className="flex gap-2">
          <Button
            variant={!selectedState ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setSelectedState(undefined);
              setPage(0);
            }}
          >
            All ({stateCounts.data?.total ?? 0})
          </Button>
          {(["NEW", "LEARNING", "REVIEW", "MASTERED"] as const).map((state) => (
            <Button
              key={state}
              variant={selectedState === state ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setSelectedState(state);
                setPage(0);
              }}
            >
              {state} ({stateCounts.data?.[state] ?? 0})
            </Button>
          ))}
        </div>
      </div>

      {/* Card list */}
      {cards.isLoading ? (
        <PageLoader />
      ) : cards.data?.cards.length === 0 ? (
        <EmptyState
          title="No cards found"
          description={
            search
              ? "Try a different search term"
              : "Import a deck to get started"
          }
        />
      ) : (
        <ScrollArea className="flex-1">
          <div className="space-y-2">
            {cards.data?.cards.map((card) => (
              <Card key={card.id} className="transition-colors hover:bg-accent/30">
                <CardContent className="flex items-center gap-4 p-4">
                  <KanjiDisplay
                    text={card.kanji}
                    reading={card.reading}
                    size="sm"
                    className="w-20 text-center"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{card.reading}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {card.meaning}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {card.progress && (
                      <span className="text-xs text-muted-foreground">
                        {Math.round((card.progress.llmMasteryScore ?? 0) * 100)}%
                      </span>
                    )}
                    <Badge
                      variant={
                        stateColors[
                          (card.progress?.state as keyof typeof stateColors) ?? "NEW"
                        ]
                      }
                    >
                      {card.progress?.state ?? "NEW"}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      )}

      {/* Pagination */}
      {(cards.data?.total ?? 0) > PAGE_SIZE && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {page * PAGE_SIZE + 1}-
            {Math.min((page + 1) * PAGE_SIZE, cards.data?.total ?? 0)} of{" "}
            {cards.data?.total}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={(page + 1) * PAGE_SIZE >= (cards.data?.total ?? 0)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
