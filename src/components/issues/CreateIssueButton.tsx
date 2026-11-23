"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui";

export function CreateIssueButton({ onClick }: { onClick: () => void }) {
  const t = useTranslation();
  return (
    <Button
      onClick={onClick}
      className="h-10 w-10 rounded-xl p-0"
      title={t("issues.newIssue")}
      aria-label={t("issues.newIssue")}
    >
      <Plus className="h-8 w-8" strokeWidth={2.5} />
    </Button>
  );
}
