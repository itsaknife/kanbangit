"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import Link from "next/link";
import { Button, Modal } from "@/components/ui";
import { ExternalLink, Copy } from "lucide-react";
import { ROUTES } from "@/constants";
import { useRepoId } from "@/hooks";
import type { DuplicateCandidate } from "@/types";
interface DuplicateWarningProps {
  candidates: DuplicateCandidate[];
  submitting: boolean;
  onConfirm: () => void;
  onBack: () => void;
  error?: string;
}
export function DuplicateWarning({
  candidates,
  submitting,
  onConfirm,
  onBack,
  error,
}: DuplicateWarningProps) {
  const t = useTranslation();
  const repoId = useRepoId();
  return (
    <Modal
      open
      title={t("issues.reviewSimilarIssues")}
      size="sm"
      onClose={() => {
        if (!submitting) onBack();
      }}
    >
      <div className="flex gap-3 text-sm">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <Copy className="size-4" aria-hidden />
        </span>
        <p className="leading-5 text-muted-foreground">
          {t("issues.aiSuggestsThisIssueMayDuplicateAn")}
        </p>
      </div>
      <ul className="my-4 max-h-[45vh] divide-y overflow-y-auto rounded-md border">
        {candidates.map((candidate) => (
          <li key={candidate.issueId} className="space-y-1.5 p-3">
            <Link
              href={ROUTES.issueDetail(repoId, candidate.issueId)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2 text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {candidate.issueNumber !== null ? "#" + candidate.issueNumber + " " : ""}
              {candidate.title}
              <ExternalLink
                className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                aria-hidden
              />
            </Link>
            <p className="break-words text-xs leading-5 text-muted-foreground">
              {candidate.reason}
            </p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">{t("issues.duplicateSuggestionOnly")}</p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2 border-t pt-4">
        <Button size="sm" variant="secondary" disabled={submitting} onClick={onBack}>
          {t("issues.backToEditing")}
        </Button>
        <Button size="sm" loading={submitting} onClick={onConfirm}>
          {t("issues.createAnyway")}
        </Button>
      </div>
    </Modal>
  );
}
