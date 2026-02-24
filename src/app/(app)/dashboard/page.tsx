"use client";

import { useMemo } from "react";
import { trpc } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressCards } from "@/components/dashboard/progress-cards";
import { MasteryHeatmap } from "@/components/dashboard/mastery-heatmap";
import { StreakCounter } from "@/components/dashboard/streak-counter";
import { ConversationStats } from "@/components/dashboard/conversation-stats";
import { PageLoader } from "@/components/shared/loading-states";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { BookOpen, MessageSquare } from "lucide-react";

export default function DashboardPage() {
  const dashboard = trpc.progress.getDashboard.useQuery({});

  // Calculate date range for heatmap (last 140 days)
  const heatmapRange = useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 140);
    return {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    };
  }, []);

  const heatmap = trpc.progress.getDailyStats.useQuery(heatmapRange);
  const convStats = trpc.progress.getConversationSummary.useQuery();

  if (dashboard.isLoading) {
    return <PageLoader />;
  }

  if (dashboard.error) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-destructive">
          Failed to load dashboard: {dashboard.error.message}
        </p>
      </div>
    );
  }

  const data = dashboard.data;
  if (!data) return null;

  const stats = [
    {
      label: "Due Today",
      value: data.dueCount,
      icon: "due" as const,
    },
    {
      label: "Mastered",
      value: data.vocabStats.totalMastered,
      subtext: `of ${data.vocabStats.totalLearned}`,
      icon: "mastered" as const,
    },
    {
      label: "In Progress",
      value: data.vocabStats.totalInProgress,
      icon: "accuracy" as const,
    },
    {
      label: "Streak",
      value: `${data.streak}d`,
      icon: "streak" as const,
    },
    {
      label: "Sessions",
      value: data.recentSessions.length,
      icon: "reviews" as const,
    },
    {
      label: "Learned",
      value: data.vocabStats.totalLearned,
      icon: "conversations" as const,
    },
  ];

  return (
    <div className="space-y-8 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex gap-3">
          <Link href="/review">
            <Button className="gap-2">
              <BookOpen className="h-4 w-4" />
              Review ({data.dueCount})
            </Button>
          </Link>
          <Link href="/conversation">
            <Button variant="outline" className="gap-2">
              <MessageSquare className="h-4 w-4" />
              Conversation
            </Button>
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <ProgressCards stats={stats} />

      {/* Streak + Heatmap row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Study Streak</CardTitle>
          </CardHeader>
          <CardContent>
            <StreakCounter
              currentStreak={data.streak}
              longestStreak={data.streak}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Activity</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <MasteryHeatmap
              data={
                heatmap.data?.map((d) => ({
                  date: d.date,
                  cardsReviewed: d.cardsReviewed,
                  score: d.cardsMastered > 0 ? Math.round((d.cardsMastered / d.cardsReviewed) * 100) : 0,
                })) ?? []
              }
              weeks={20}
            />
          </CardContent>
        </Card>
      </div>

      {/* Weak words */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Words to Review</CardTitle>
        </CardHeader>
        <CardContent>
          {data.weakWords.length > 0 ? (
            <div className="space-y-2">
              {data.weakWords.map((word) => (
                <div
                  key={word.cardId}
                  className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
                >
                  <div>
                    <span className="text-lg font-medium">
                      {word.kanji}
                    </span>
                    <span className="ml-2 text-sm text-muted-foreground">
                      {word.meaning}
                    </span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {Math.round(word.masteryScore * 100)}%
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No weak words! Keep it up.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Conversation practice stats */}
      {convStats.data && (
        <ConversationStats
          recentSessions={convStats.data.recentSessions}
          totalSessions={convStats.data.totalSessions}
          totalMinutes={convStats.data.totalMinutes}
          uniqueVocabUsed={convStats.data.uniqueVocabUsed}
        />
      )}
    </div>
  );
}
