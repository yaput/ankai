"use client";

import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Clock, BookOpen } from "lucide-react";

interface ConversationStat {
  id: string;
  scenario: string;
  date: string;
  messageCount: number;
  durationMinutes: number;
  vocabUsed: number;
  tier: number;
}

interface ConversationStatsProps {
  recentSessions: ConversationStat[];
  totalSessions: number;
  totalMinutes: number;
  uniqueVocabUsed: number;
  className?: string;
}

/**
 * Summary of conversation practice activity.
 * Shows aggregate stats and recent session history.
 */
export function ConversationStats({
  recentSessions,
  totalSessions,
  totalMinutes,
  uniqueVocabUsed,
  className,
}: ConversationStatsProps) {
  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="h-4 w-4" />
          Conversation Practice
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Aggregate stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold">{totalSessions}</p>
            <p className="text-xs text-muted-foreground">Sessions</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold">{totalMinutes}</p>
            <p className="text-xs text-muted-foreground">Minutes</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold">{uniqueVocabUsed}</p>
            <p className="text-xs text-muted-foreground">Vocab Used</p>
          </div>
        </div>

        {/* Recent sessions */}
        {recentSessions.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-medium uppercase text-muted-foreground">
              Recent
            </h4>
            <div className="space-y-2">
              {recentSessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {session.scenario}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" />
                        {session.messageCount}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {session.durationMinutes}m
                      </span>
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        {session.vocabUsed}
                      </span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="ml-2 shrink-0">
                    T{session.tier}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {recentSessions.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No conversation sessions yet. Start practicing!
          </p>
        )}
      </CardContent>
    </Card>
  );
}
