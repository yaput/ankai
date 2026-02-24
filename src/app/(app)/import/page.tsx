"use client";

import { useCallback, useState } from "react";
import { FileUploader } from "@/components/import/file-uploader";
import { ImportProgress } from "@/components/import/import-progress";
import { ImportSummary } from "@/components/import/import-summary";
import { useRouter } from "next/navigation";
import type { ImportResult } from "@/types/card";

/** Response shape from POST /api/import */
interface ImportApiResponse {
  deckId: string;
  deckName: string;
  totalCards: number;
  mediaUploaded: number;
  errors: string[];
  error?: string;
}

type ImportPhase =
  | "idle"
  | "uploading"
  | "parsing"
  | "importing-cards"
  | "uploading-media"
  | "complete"
  | "error";

export default function ImportPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<ImportPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const handleFileSelect = useCallback(
    async (file: File) => {
      setPhase("uploading");
      setProgress(10);
      setCurrentStep("Uploading file...");
      setError(undefined);

      try {
        // Send binary file directly via FormData — no base64 bloat
        const formData = new FormData();
        formData.append("file", file);

        setPhase("importing-cards");
        setProgress(30);
        setCurrentStep("Uploading & parsing Anki package...");

        const response = await fetch("/api/import", {
          method: "POST",
          body: formData,
        });

        const result: ImportApiResponse = await response.json();

        if (!response.ok) {
          throw new Error(result.error ?? `Import failed (HTTP ${response.status})`);
        }

        setPhase("uploading-media");
        setProgress(80);
        setCurrentStep("Processing media files...");

        // Small delay for UX
        await new Promise((r) => setTimeout(r, 500));

        setPhase("complete");
        setProgress(100);
        setImportResult({
          deckId: result.deckId,
          deckName: result.deckName,
          totalCards: result.totalCards,
          mediaUploaded: result.mediaUploaded,
          errors: result.errors,
        });
      } catch (err) {
        setPhase("error");
        setError(
          err instanceof Error ? err.message : "Import failed. Please try again.",
        );
      }
    },
    [],
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Import Deck</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Import an Anki .apkg file to start studying. The Kaishi 1.5k deck is
          recommended for beginners.
        </p>
      </div>

      {phase === "idle" && (
        <FileUploader onFileSelect={handleFileSelect} />
      )}

      {phase !== "idle" && phase !== "complete" && !importResult && (
        <ImportProgress
          phase={phase}
          progress={progress}
          currentStep={currentStep}
          error={error}
        />
      )}

      {importResult && (
        <ImportSummary
          result={importResult}
          onStartReview={() => router.push("/review")}
          onViewCards={() => router.push("/cards")}
        />
      )}

      {phase === "error" && (
        <div className="text-center">
          <button
            onClick={() => {
              setPhase("idle");
              setError(undefined);
            }}
            className="text-sm text-primary hover:underline"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
