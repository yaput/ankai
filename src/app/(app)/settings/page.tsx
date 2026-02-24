"use client";

import { useState, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageLoader } from "@/components/shared/loading-states";
import {
  User,
  Mail,
  Download,
  Trash2,
  Save,
  Loader2,
  Check,
  Volume2,
  Languages,
} from "lucide-react";

export default function SettingsPage() {
  const settings = trpc.settings.get.useQuery();
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: () => {
      settings.refetch();
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    },
  });
  const exportData = trpc.settings.exportData.useMutation();

  const [sessionSize, setSessionSize] = useState(20);
  const [dailyGoal, setDailyGoal] = useState(50);
  const [autoPlayAudio, setAutoPlayAudio] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Sync local state when settings load
  useEffect(() => {
    if (settings.data) {
      setSessionSize(settings.data.sessionSize);
      setDailyGoal(settings.data.dailyGoal);
      setAutoPlayAudio(settings.data.autoPlayAudio);
      setShowFurigana(settings.data.showFurigana);
    }
  }, [settings.data]);

  const handleSave = useCallback(() => {
    setSaveStatus("saving");
    updateSettings.mutate({
      sessionSize,
      dailyGoal,
      autoPlayAudio,
      showFurigana,
    });
  }, [sessionSize, dailyGoal, autoPlayAudio, showFurigana, updateSettings]);

  const handleExport = useCallback(async () => {
    try {
      const data = await exportData.mutateAsync();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kaishi-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export failed:", err);
    }
  }, [exportData]);

  const handleDeleteAccount = useCallback(() => {
    setShowDeleteConfirm(false);
    alert("Account deletion is disabled in solo/dev mode.");
  }, []);

  if (settings.isLoading) return <PageLoader />;

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      {/* Account */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <User className="h-4 w-4 text-muted-foreground" />
            <div className="flex-1">
              <p className="text-sm font-medium">Dev User</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">dev@kaishi.local</p>
            </div>
            <Badge variant="secondary">Local</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Review preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Review Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1">
            <label htmlFor="session-size" className="text-sm font-medium">
              Session Size
            </label>
            <Input
              id="session-size"
              type="number"
              value={sessionSize}
              onChange={(e) => setSessionSize(Number(e.target.value))}
              min={5}
              max={100}
              className="w-32"
            />
            <p className="text-xs text-muted-foreground">
              Number of cards per review session (5-100)
            </p>
          </div>

          <div className="space-y-1">
            <label htmlFor="daily-goal" className="text-sm font-medium">
              Daily Goal
            </label>
            <Input
              id="daily-goal"
              type="number"
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              min={10}
              max={500}
              className="w-32"
            />
            <p className="text-xs text-muted-foreground">
              Target cards to review per day (10-500)
            </p>
          </div>

          {/* Toggle: Auto-play audio */}
          <label className="flex cursor-pointer items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-3">
              <Volume2 className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Auto-play Audio</p>
                <p className="text-xs text-muted-foreground">
                  Automatically play card audio during reviews
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoPlayAudio}
              onChange={(e) => setAutoPlayAudio(e.target.checked)}
              className="h-4 w-4 rounded accent-primary"
            />
          </label>

          {/* Toggle: Show furigana */}
          <label className="flex cursor-pointer items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-3">
              <Languages className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Show Furigana</p>
                <p className="text-xs text-muted-foreground">
                  Display reading hints above kanji characters
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={showFurigana}
              onChange={(e) => setShowFurigana(e.target.checked)}
              className="h-4 w-4 rounded accent-primary"
            />
          </label>

          {/* Save button */}
          <Button onClick={handleSave} disabled={saveStatus === "saving"} className="gap-2">
            {saveStatus === "saving" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : saveStatus === "saved" ? (
              <Check className="h-4 w-4" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saveStatus === "saving"
              ? "Saving..."
              : saveStatus === "saved"
                ? "Saved!"
                : "Save Preferences"}
          </Button>
        </CardContent>
      </Card>

      {/* Data */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Export your progress data or delete your account and all associated data.
          </p>
          <div className="flex gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
              disabled={exportData.isPending}
              className="gap-2"
            >
              {exportData.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Export Data
            </Button>

            {!showDeleteConfirm ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowDeleteConfirm(true)}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Delete Account
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-sm text-destructive">Are you sure?</span>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDeleteAccount}
                >
                  Yes, Delete
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
