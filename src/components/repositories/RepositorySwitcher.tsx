"use client";
import { Tooltip } from "@/components/ui/Tooltip";
import { useTranslation } from "@/providers/LanguageProvider";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@/hooks";
import { useState } from "react";
import {
  Check,
  ChevronsUpDown,
  FolderGit2,
  LayoutGrid,
  Plus,
  Search,
  Download,
} from "lucide-react";
import { Button, Input, Popover, PopoverContent, PopoverTrigger } from "@/components/ui";
import { useRepositories } from "@/hooks";
import { useRepositoriesStore } from "@/stores";
import { ROUTES } from "@/constants";
import { getErrorMessage } from "@/utils";
import { CreateRepositoryForm } from "./CreateRepositoryForm";
import { ImportRepositoryDialog } from "./ImportRepositoryDialog";

export function RepositorySwitcher() {
  const t = useTranslation();
  const { user } = useAuth();
  const githubLinked = !!user?.identities?.some((i) => i.provider === "GITHUB");
  const { repoId } = useParams<{ repoId?: string }>();
  const { repositories, loading, error, reload } = useRepositories();
  const detail = useRepositoriesStore((s) => (repoId ? s.details[repoId]?.data : undefined));
  const fetchAvailable = useRepositoriesStore((s) => s.fetchAvailable);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<"create" | "import" | null>(null);
  const current = repositories.find((r) => r.id === repoId) ?? detail;
  const items = repositories.filter(
    (r) =>
      r.isConnected &&
      (r.displayName ?? r.fullName).toLowerCase().includes(search.trim().toLowerCase()),
  );
  const startAction = (next: "create" | "import") => {
    setOpen(false);
    setAction(next);
    if (next === "import") void fetchAvailable();
  };
  return (
    <>
      <Link
        href={repoId ? ROUTES.board(repoId) : ROUTES.repositories}
        onClick={() => setOpen(false)}
        className="flex h-7 min-w-0 items-center rounded-md px-1.5 text-xs font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="max-w-[35vw] truncate sm:max-w-80">
          {current?.displayName ?? current?.fullName ?? "Kanbangit"}
        </span>
      </Link>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setSearch("");
        }}
      >
        <Tooltip content={t("repositories.selectProject")}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t("repositories.selectProject")}
              className="flex h-7 w-6 shrink-0 items-center justify-center rounded-md text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronsUpDown className="h-3 w-3 shrink-0 text-muted-foreground" />
            </button>
          </PopoverTrigger>
        </Tooltip>
        <PopoverContent
          compact
          align="start"
          sideOffset={4}
          style={{ width: "min(18rem, calc(100vw - 2rem))" }}
        >
          <div className="relative border-b px-1 pb-1">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-3.5 h-3.5 w-3.5 text-muted-foreground"
            />
            <Input
              aria-label={t("repositories.searchProjects")}
              placeholder={t("repositories.findAProject")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 border-0 bg-transparent pl-7 text-xs shadow-none"
            />
          </div>
          <Link
            href={ROUTES.repositories}
            onClick={() => setOpen(false)}
            className="my-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-accent"
          >
            <LayoutGrid className="h-4 w-4 text-muted-foreground" />
            {t("repositories.allProjects")}
            {!repoId && <Check className="ml-auto h-4 w-4" />}
          </Link>
          <div className="max-h-64 overflow-y-auto border-t py-1">
            {loading && (
              <p role="status" className="px-3 py-3 text-xs text-muted-foreground">
                {t("repositories.loadingProjects")}
              </p>
            )}
            {error && (
              <div role="alert" className="px-3 py-2 text-xs text-destructive">
                {getErrorMessage(error)}
                <Button variant="ghost" size="sm" onClick={() => void reload()}>
                  {t("common.retry")}
                </Button>
              </div>
            )}
            {!loading && !error && !items.length && (
              <p className="px-3 py-3 text-xs text-muted-foreground">
                {search
                  ? t("repositories.noProjectsFound")
                  : t("repositories.noImportedRepositoriesYet")}
              </p>
            )}
            {items.map((repo) => (
              <Tooltip key={repo.id} content={repo.displayName ?? repo.fullName}>
                <Link
                  href={ROUTES.board(repo.id)}
                  onClick={() => setOpen(false)}
                  aria-current={repo.id === repoId ? "page" : undefined}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <FolderGit2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{repo.displayName ?? repo.fullName}</span>
                  {repo.id === repoId && <Check className="ml-auto h-4 w-4 shrink-0" />}
                </Link>
              </Tooltip>
            ))}
          </div>
          <div className="space-y-0.5 border-t pt-1">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-xs"
              onClick={() => startAction("create")}
            >
              <Plus className="h-4 w-4" />
              {t("repositories.newRepository")}
            </Button>
            {githubLinked && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-xs"
                onClick={() => startAction("import")}
              >
                <Download className="h-4 w-4" />
                {t("repositories.importRepository")}
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
      {action === "create" && (
        <CreateRepositoryForm initialOpen hideTrigger onClose={() => setAction(null)} />
      )}
      {action === "import" && (
        <ImportRepositoryDialog initialOpen hideTrigger onClose={() => setAction(null)} />
      )}
    </>
  );
}
