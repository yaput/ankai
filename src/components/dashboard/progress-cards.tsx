"use client";

import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import {
  BookOpen,
  Brain,
  Target,
  Clock,
  TrendingUp,
  MessageSquare,
} from "lucide-react";

interface StatCardData {
  label: string;
  value: string | number;
  subtext?: string;
  icon: "due" | "mastered" | "accuracy" | "streak" | "reviews" | "conversations";
  trend?: { value: number; isPositive: boolean };
}

interface ProgressCardsProps {
  stats: StatCardData[];
  className?: string;
}

const iconMap = {
  due: BookOpen,
  mastered: Brain,
  accuracy: Target,
  streak: Clock,
  reviews: TrendingUp,
  conversations: MessageSquare,
} as const;

const colorMap = {
  due: "text-orange-500 bg-orange-50 dark:bg-orange-950",
  mastered: "text-green-500 bg-green-50 dark:bg-green-950",
  accuracy: "text-blue-500 bg-blue-50 dark:bg-blue-950",
  streak: "text-purple-500 bg-purple-50 dark:bg-purple-950",
  reviews: "text-indigo-500 bg-indigo-50 dark:bg-indigo-950",
  conversations: "text-pink-500 bg-pink-50 dark:bg-pink-950",
} as const;

/**
 * Grid of stat cards for the dashboard overview.
 * Shows due count, mastered, accuracy, streak, total reviews, conversations.
 */
export function ProgressCards({ stats, className }: ProgressCardsProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6",
        className,
      )}
    >
      {stats.map((stat) => {
        const Icon = iconMap[stat.icon];
        const colors = colorMap[stat.icon];

        return (
          <Card key={stat.label}>
            <CardContent className="flex items-start gap-3 p-4">
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                  colors,
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-bold leading-none">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stat.label}
                </p>
                {stat.subtext && (
                  <p className="text-xs text-muted-foreground">
                    {stat.subtext}
                  </p>
                )}
                {stat.trend && (
                  <p
                    className={cn(
                      "mt-0.5 text-xs font-medium",
                      stat.trend.isPositive
                        ? "text-green-600"
                        : "text-red-600",
                    )}
                  >
                    {stat.trend.isPositive ? "+" : ""}
                    {stat.trend.value}% vs last week
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
