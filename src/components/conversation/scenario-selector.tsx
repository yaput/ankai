"use client";

import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lock, MessageSquare } from "lucide-react";
import type { AvailableScenario } from "@/types/conversation";
import { CONVERSATION_TIERS } from "@/types/conversation";

interface ScenarioSelectorProps {
  scenarios: AvailableScenario[];
  currentTier: number;
  masteredCards: number;
  onSelect: (scenario: AvailableScenario) => void;
  className?: string;
}

/**
 * Grid of conversation scenarios grouped by tier.
 * Locked scenarios show requirement for unlocking.
 */
export function ScenarioSelector({
  scenarios,
  currentTier,
  masteredCards,
  onSelect,
  className,
}: ScenarioSelectorProps) {
  // Group scenarios by tier
  const grouped = new Map<number, AvailableScenario[]>();
  for (const s of scenarios) {
    const tier = s.tier;
    if (!grouped.has(tier)) grouped.set(tier, []);
    grouped.get(tier)!.push(s);
  }

  return (
    <div className={cn("space-y-6", className)}>
      {Array.from(grouped.entries())
        .sort(([a], [b]) => a - b)
        .map(([tier, tierScenarios]) => {
          const tierConfig = CONVERSATION_TIERS[tier as keyof typeof CONVERSATION_TIERS];
          const isUnlocked = tier <= currentTier;

          return (
            <div key={tier} className="space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">
                  Tier {tier}
                </h3>
                {tierConfig && (
                  <Badge variant={isUnlocked ? "default" : "secondary"}>
                    {tierConfig.minCards}+ cards
                  </Badge>
                )}
                {!isUnlocked && (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Lock className="h-3 w-3" />
                    Need {(tierConfig?.minCards ?? 0) - masteredCards} more
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {tierScenarios.map((scenario) => (
                  <ScenarioCard
                    key={scenario.scenario}
                    scenario={scenario}
                    locked={!isUnlocked}
                    onSelect={() => onSelect(scenario)}
                  />
                ))}
              </div>
            </div>
          );
        })}
    </div>
  );
}

function ScenarioCard({
  scenario,
  locked,
  onSelect,
}: {
  scenario: AvailableScenario;
  locked: boolean;
  onSelect: () => void;
}) {
  return (
    <Card
      className={cn(
        "cursor-pointer transition-colors",
        locked
          ? "cursor-not-allowed opacity-50"
          : "hover:border-primary hover:bg-accent/50",
      )}
      onClick={locked ? undefined : onSelect}
    >
      <CardHeader className="p-4 pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          {locked ? (
            <Lock className="h-4 w-4 text-muted-foreground" />
          ) : (
            <MessageSquare className="h-4 w-4 text-primary" />
          )}
          {scenario.displayName}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <p className="text-xs text-muted-foreground">
          {scenario.description}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {scenario.requiredCards} cards required
        </p>
      </CardContent>
    </Card>
  );
}
