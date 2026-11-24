"use client";
import { Tooltip } from "@/components/ui/Tooltip";
import { useTranslation } from "@/providers/LanguageProvider";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  Clock3,
  ListTodo,
  Tags,
  RefreshCw,
  Bell,
  Users,
  Settings,
} from "lucide-react";
import { useRepository } from "@/hooks/useRepository";
import { ROUTES } from "@/constants";
import { cn } from "@/utils";

export function RepositorySidebar({ repoId }: { repoId: string }) {
  const t = useTranslation();
  const pathname = usePathname();
  const { repository } = useRepository(repoId);
  const workActive =
    pathname.startsWith(ROUTES.board(repoId)) || pathname.startsWith(ROUTES.issues(repoId));
  const entries = [
    { href: ROUTES.board(repoId), label: t("common.issues"), icon: ListTodo, active: workActive },
    { href: ROUTES.dashboard(repoId), label: "Dashboard", icon: ChartNoAxesCombined },
    { href: `/projects/${repoId}/time`, label: t("common.time"), icon: Clock3 },
    { href: `/projects/${repoId}/teams`, label: "Team", icon: Users },
    { href: `/projects/${repoId}/notifications`, label: t("common.notifications"), icon: Bell },
    ...(repository?.canManage === true
      ? [
          { href: `/projects/${repoId}/trackers`, label: "Trackers", icon: Tags },
          {
            href: `/projects/${repoId}/settings`,
            label: t("common.projectSettings"),
            icon: Settings,
          },
        ]
      : []),
    ...(repository?.canManage && repository.providerType === "GITHUB"
      ? [{ href: `/projects/${repoId}/sync`, label: "GitHub Sync", icon: RefreshCw }]
      : []),
  ];
  return (
    <aside className="group relative z-30 shrink-0 border-b md:w-12 md:border-b-0">
      <div className="bg-card p-2 md:sticky md:top-0 md:min-h-[calc(100vh-2.75rem)] md:w-12 md:overflow-hidden md:border-r md:transition-[width,box-shadow] md:duration-150 md:group-hover:w-48 md:group-hover:shadow-xl md:group-focus-within:w-48 md:group-focus-within:shadow-xl motion-reduce:transition-none">
        <Tooltip content={t("common.allProjects")}>
          <Link
            href={ROUTES.repositories}
            aria-label={t("common.allProjects")}
            className="mb-2 hidden h-8 items-center gap-2 overflow-hidden whitespace-nowrap rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:flex"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="md:invisible md:group-hover:visible md:group-focus-within:visible">
              {t("common.allProjects")}
            </span>
          </Link>
        </Tooltip>
        <nav
          aria-label={t("common.projectNavigation")}
          className="flex gap-0.5 overflow-x-auto md:flex-col md:overflow-visible"
        >
          {entries.map(({ href, label, icon: Icon, active }) => {
            const selected = active ?? pathname.startsWith(href);
            return (
              <Tooltip key={href} content={t(label)}>
                <Link
                  href={href}
                  aria-current={selected ? "page" : undefined}
                  aria-label={t(label)}
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-2 overflow-hidden whitespace-nowrap rounded-md px-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "bg-accent font-medium text-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="md:invisible md:group-hover:visible md:group-focus-within:visible">
                    {t(label)}
                  </span>
                </Link>
              </Tooltip>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
