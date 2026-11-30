"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks";
import { ROUTES } from "@/constants";
import { FormHeader, Select } from "@/components/ui";
import { cn } from "@/utils";
import { useLanguage } from "@/providers/LanguageProvider";
import { ConnectedAccounts } from "./ConnectedAccounts";
import { ProfileSettings } from "./ProfileSettings";
import { ThemeOptions } from "./PreferenceControls";
import { DeleteAccountSection } from "./DeleteAccountSection";
import { navigateSettingsSection } from "@/utils/settingsNavigation";

export function AccountSettings() {
  const t = useTranslation();
  const { language, setLanguage } = useLanguage();
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState("profile");
  if (!user) return null;
  return (
    <div className="min-h-[calc(100vh-2.75rem)] md:grid md:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="border-b bg-card/50 md:border-b-0 md:border-r">
        <Link
          href={ROUTES.repositories}
          className="flex items-center gap-2 border-b px-5 py-4 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("common.backToWorkspace")}
        </Link>
        <nav aria-label={t("auth.accountSettings")} className="space-y-1 p-3 md:sticky md:top-0">
          <p className="px-2 pb-2 pt-4 text-[11px] uppercase tracking-wider text-muted-foreground">
            {t("auth.accountSettings")}
          </p>
          {[
            { id: "profile", label: t("auth.profile") },
            { id: "connections", label: t("auth.connectedAccounts") },
            { id: "general", label: t("auth.generalSettings") },
            { id: "appearance", label: t("auth.appearance") },
            { id: "delete-account", label: t("auth.dangerZone") },
          ].map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(event) => {
                if (navigateSettingsSection(event, id)) setActiveSection(id);
              }}
              aria-current={activeSection === id ? "location" : undefined}
              className={cn(
                "block rounded-md px-3 py-1.5 text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                activeSection === id ? "bg-accent font-medium" : "text-muted-foreground",
              )}
            >
              {t(label)}
            </a>
          ))}
        </nav>
      </aside>
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-10 px-5 py-8 sm:px-10 lg:px-12 lg:py-10">
        <div>
          <h1 className="text-xl font-semibold">{t("auth.accountSettings")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("auth.manageYourProfileAndKanbanGitExperience")}
          </p>
        </div>
        <section id="profile" className="scroll-mt-6 space-y-4">
          <h2 className="text-base font-semibold">
            <FormHeader
              context={user.displayName || user.name || user.login}
              title={t("auth.profile")}
            />
          </h2>
          <ProfileSettings user={user} />
        </section>
        <ConnectedAccounts />
        <section id="general" className="scroll-mt-6 space-y-4">
          <h2 className="text-base font-semibold">{t("auth.generalSettings")}</h2>
          <div className="max-w-sm">
            <Select
              label={t("auth.language")}
              value={language}
              options={[
                { value: "vi", label: "VI — Tiếng Việt" },
                { value: "en", label: "ENG — English" },
              ]}
              onChange={(value) => setLanguage(value === "en" ? "en" : "vi")}
            />
          </div>
        </section>
        <section id="appearance" className="scroll-mt-6 space-y-4">
          <h2 className="text-base font-semibold">{t("auth.appearance")}</h2>
          <div className="grid items-start gap-5 rounded-lg border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:p-5">
            <div>
              <p className="text-sm font-medium">{t("auth.theme")}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("auth.chooseALightOrDarkAppearanceFor")}
              </p>
            </div>
            <ThemeOptions preview />
          </div>
        </section>
        <DeleteAccountSection login={user.login} />
      </div>
    </div>
  );
}
