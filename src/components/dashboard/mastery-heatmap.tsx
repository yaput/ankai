"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface DayData {
  date: string; // ISO date string (YYYY-MM-DD)
  cardsReviewed: number;
  score: number; // 0-100 average accuracy
}

interface MasteryHeatmapProps {
  data: DayData[];
  weeks?: number;
  className?: string;
}

const DAYS = ["Mon", "", "Wed", "", "Fri", "", "Sun"] as const;
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

function getIntensity(cardsReviewed: number, score: number): number {
  if (cardsReviewed === 0) return 0;
  // Weighted: activity (60%) + quality (40%)
  const activityLevel = Math.min(cardsReviewed / 50, 1); // caps at 50 cards
  const qualityLevel = score / 100;
  return activityLevel * 0.6 + qualityLevel * 0.4;
}

const intensityClasses = [
  "bg-muted",
  "bg-green-200 dark:bg-green-900",
  "bg-green-300 dark:bg-green-800",
  "bg-green-500 dark:bg-green-600",
  "bg-green-700 dark:bg-green-400",
] as const;

function intensityToClass(intensity: number): string {
  if (intensity === 0) return intensityClasses[0];
  if (intensity < 0.25) return intensityClasses[1];
  if (intensity < 0.5) return intensityClasses[2];
  if (intensity < 0.75) return intensityClasses[3];
  return intensityClasses[4];
}

/**
 * GitHub-style activity heatmap showing review activity and quality.
 * Darker green = more cards reviewed + higher accuracy.
 */
export function MasteryHeatmap({
  data,
  weeks = 20,
  className,
}: MasteryHeatmapProps) {
  const grid = useMemo(() => {
    // Build a lookup map
    const dataMap = new Map<string, DayData>();
    for (const d of data) {
      dataMap.set(d.date, d);
    }

    // Generate grid starting from (weeks) ago
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - weeks * 7);
    // Align to Monday
    const dayOfWeek = startDate.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    startDate.setDate(startDate.getDate() + mondayOffset);

    const columns: Array<{
      month: string;
      days: Array<{
        date: string;
        intensity: number;
        cardsReviewed: number;
        score: number;
        isToday: boolean;
        isFuture: boolean;
      }>;
    }> = [];

    const current = new Date(startDate);
    const todayStr = today.toISOString().split("T")[0];

    while (current <= today || columns.length < weeks) {
      const weekDays: typeof columns[number]["days"] = [];
      const firstDayMonth = MONTHS[current.getMonth()];

      for (let d = 0; d < 7; d++) {
        const dateStr = current.toISOString().split("T")[0];
        const dayData = dataMap.get(dateStr);
        const isFuture = current > today;

        weekDays.push({
          date: dateStr,
          intensity: dayData
            ? getIntensity(dayData.cardsReviewed, dayData.score)
            : 0,
          cardsReviewed: dayData?.cardsReviewed ?? 0,
          score: dayData?.score ?? 0,
          isToday: dateStr === todayStr,
          isFuture,
        });

        current.setDate(current.getDate() + 1);
      }

      columns.push({ month: firstDayMonth, days: weekDays });

      if (columns.length >= weeks) break;
    }

    return columns;
  }, [data, weeks]);

  // Derive month labels from columns
  const monthLabels = useMemo(() => {
    const labels: Array<{ label: string; colIndex: number }> = [];
    let lastMonth = "";
    for (let i = 0; i < grid.length; i++) {
      const month = grid[i].month;
      if (month !== lastMonth) {
        labels.push({ label: month, colIndex: i });
        lastMonth = month;
      }
    }
    return labels;
  }, [grid]);

  return (
    <div className={cn("space-y-2", className)}>
      {/* Month labels */}
      <div className="flex pl-8">
        {monthLabels.map(({ label, colIndex }) => (
          <span
            key={`${label}-${colIndex}`}
            className="text-xs text-muted-foreground"
            style={{
              marginLeft: colIndex === monthLabels[0].colIndex ? 0 : undefined,
              position: "relative",
              left: `${colIndex * 14}px`,
            }}
          >
            {label}
          </span>
        ))}
      </div>

      {/* Heatmap grid */}
      <div className="flex gap-0.5">
        {/* Day labels */}
        <div className="flex flex-col gap-0.5">
          {DAYS.map((day, i) => (
            <span
              key={i}
              className="flex h-3 w-7 items-center text-[10px] text-muted-foreground"
            >
              {day}
            </span>
          ))}
        </div>

        {/* Columns (weeks) */}
        {grid.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-0.5">
            {week.days.map((day) => (
              <div
                key={day.date}
                className={cn(
                  "h-3 w-3 rounded-sm",
                  day.isFuture
                    ? "bg-transparent"
                    : intensityToClass(day.intensity),
                  day.isToday && "ring-1 ring-primary ring-offset-1",
                )}
                title={
                  day.isFuture
                    ? ""
                    : `${day.date}: ${day.cardsReviewed} cards, ${day.score}% accuracy`
                }
              />
            ))}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-1 pl-8">
        <span className="mr-1 text-xs text-muted-foreground">Less</span>
        {intensityClasses.map((cls, i) => (
          <div key={i} className={cn("h-3 w-3 rounded-sm", cls)} />
        ))}
        <span className="ml-1 text-xs text-muted-foreground">More</span>
      </div>
    </div>
  );
}
