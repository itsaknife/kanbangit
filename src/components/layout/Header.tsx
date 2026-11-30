"use client";
import { Tooltip } from "@/components/ui/Tooltip";
import { useTranslation } from "@/providers/LanguageProvider";

import Link from "next/link";
import { Avatar, Popover, PopoverTrigger, PopoverContent } from "@/components/ui";
import { ROUTES } from "@/constants";
import { useAuth } from "@/hooks";
import { ThemeToggle } from "./ThemeToggle";
import { PanelsTopLeft, UserRound } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { RepositorySwitcher } from "@/components/repositories/RepositorySwitcher";
import { useState } from "react";
import { useParams } from "next/navigation";
import { MentionNotifications } from "@/components/notifications/MentionNotifications";
import { ThemeOptions, LanguageOptions } from "@/components/auth/PreferenceControls";

export function Header() {
  const t = useTranslation();
  const { user } = useAuth();
  const { repoId } = useParams<{ repoId?: string }>();
  const [accountOpen, setAccountOpen] = useState(false);

  return (
    <header className="border-b bg-card/95 backdrop-blur">
      <div className="flex h-11 w-full items-center justify-between gap-2 px-3 lg:px-2">
        <div className="flex min-w-0 items-center gap-1">
          <Tooltip content={t("common.kanbangitHome")}>
            <Link
              href={ROUTES.repositories}
              aria-label={t("common.kanbangitHome")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-emerald-500 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PanelsTopLeft className="h-5 w-5" aria-hidden />
            </Link>
          </Tooltip>
          <RepositorySwitcher />
        </div>

        {user && (
          <div className="flex shrink-0 items-center gap-1">
            <ThemeToggle />
            {repoId && <MentionNotifications key={repoId} projectId={repoId} />}
            <Popover open={accountOpen} onOpenChange={setAccountOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={t("common.openAccountMenu")}
                  className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Avatar
                    src={user.customAvatarUrl || user.avatarUrl}
                    alt={user.login}
                    size={24}
                    unoptimized
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" compact>
                <div className="border-b px-2 py-2">
                  <p className="truncate text-xs font-medium">
                    {user.displayName || user.name || user.login}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">@{user.login}</p>
                </div>
                <Link
                  href={ROUTES.settings}
                  onClick={() => setAccountOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <UserRound className="h-4 w-4" />
                  {t("common.account")}
                </Link>
                <div className="mt-1">
                  <ThemeOptions />
                  <LanguageOptions />
                </div>
              </PopoverContent>
            </Popover>
            <LogoutButton />
          </div>
        )}
      </div>
    </header>
  );
}
