"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Badge, Button, buttonClassName, Card } from "@/components/ui";
import { ROUTES } from "@/constants";
import type { Repository } from "@/types/repository.types";
import { ProjectNotificationBadge } from "@/components/notifications/ProjectNotificationBadge";

interface RepositoryCardProps {
  repository: Repository;
  connecting: boolean;
  onConnect: (repoId: string) => void;
}

export function RepositoryCard({ repository, connecting, onConnect }: RepositoryCardProps) {
  const t = useTranslation();
  return (
    <Card className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-semibold">
            {repository.displayName ?? repository.fullName}
          </h3>
          <ProjectNotificationBadge projectId={repository.id} />
          {repository.isPrivate && <Badge>{t("repositories.private")}</Badge>}
        </div>
        {repository.description && (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{repository.description}</p>
        )}
        <p className="mt-2 text-xs text-zinc-500">
          {repository.openIssuesCount} {t("repositories.openIssues")}
        </p>
      </div>

      {repository.isConnected ? (
        <div className="flex shrink-0 items-center gap-2">
          {repository.canManage && repository.providerType === "GITHUB" && (
            <Button
              size="icon"
              variant="secondary"
              disabled={connecting}
              aria-label={t("repositories.sync", {
                value0: repository.displayName ?? repository.fullName,
              })}
              title={t("repositories.syncAgain")}
              onClick={() => onConnect(repository.id)}
            >
              <RefreshCw
                aria-hidden
                className={`h-4 w-4 ${connecting ? "motion-safe:animate-spin" : ""}`}
              />
            </Button>
          )}
          <Link href={ROUTES.board(repository.id)} className={buttonClassName({ size: "sm" })}>
            {t("repositories.openBoard")}
          </Link>
        </div>
      ) : repository.canManage ? (
        <Button
          size="sm"
          variant="secondary"
          loading={connecting}
          onClick={() => onConnect(repository.id)}
        >
          {t("repositories.connect")}
        </Button>
      ) : (
        // Chỉ owner (admin repo trên GitHub) mới được kết nối
        <span className="shrink-0 text-xs text-zinc-500">
          {t("repositories.waitingForOwnerToConnect")}
        </span>
      )}
    </Card>
  );
}
