"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useEffect, useState } from "react";
import { useRepoId } from "@/hooks";
import { useNotificationPreferencesStore } from "@/stores/notification-preferences.store";
import type { NotificationPreferences as Preferences } from "@/types/notification.types";
import { Button, Checkbox, ErrorMessage, Spinner } from "@/components/ui";
const groups: {
  key: keyof Preferences;
  emailKey: keyof Preferences;
  label: string;
  description: string;
}[] = [
  {
    key: "assignment",
    emailKey: "emailAssignment",
    label: "common.assignmentCategory",
    description: "notifications.whenWorkIsAssignedToYou",
  },
  {
    key: "mention",
    emailKey: "emailMention",
    label: "common.mentionCategory",
    description: "notifications.whenYouAreMentionedInAComment",
  },
  {
    key: "status",
    emailKey: "emailStatus",
    label: "common.statusCategory",
    description: "notifications.whenAnIssueSStatusChanges",
  },
  {
    key: "deadline",
    emailKey: "emailDeadline",
    label: "common.deadlineCategory",
    description: "notifications.dueDateRemindersAt0800Vietnam",
  },
];
export function NotificationPreferences() {
  const t = useTranslation();
  const id = useRepoId();
  const state = useNotificationPreferencesStore((s) => s.byProject[id]);
  const load = useNotificationPreferencesStore((s) => s.load);
  const save = useNotificationPreferencesStore((s) => s.save);
  const [draft, setDraft] = useState<Partial<Preferences>>({});
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    void load(id);
  }, [id, load]);
  const values = state?.data ? { ...state.data, ...draft } : undefined;
  return (
    <section className="max-w-2xl space-y-4">
      <div className="border-b pb-3">
        <h1 className="text-base font-semibold">{t("common.notifications")}</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("notifications.chooseInAppAndEmailNotificationsFor")}
        </p>
      </div>
      {state?.loading && <Spinner />}
      {state?.error && <ErrorMessage message={state.error} onRetry={() => load(id)} />}
      {values && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSaved(false);
            if (await save(id, values)) {
              setDraft({});
              setSaved(true);
            }
          }}
        >
          <fieldset
            disabled={state?.saving || state?.loading}
            className="divide-y rounded-md border"
          >
            <div className="grid grid-cols-[1fr_4rem_4rem] gap-2 px-3 py-2 text-center text-xs text-muted-foreground">
              <span className="text-left">{t("notifications.category")}</span>
              <span>{t("common.inApp")}</span>
              <span>Email</span>
            </div>
            {groups.map((group) => (
              <div
                key={group.key}
                className="grid grid-cols-[1fr_4rem_4rem] items-center gap-2 px-3 py-3"
              >
                <span>
                  <span className="block text-sm font-medium">{t(group.label)}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t(group.description)}
                  </span>
                </span>
                {[
                  { key: group.key, channel: "In-app" },
                  { key: group.emailKey, channel: "Email" },
                ].map(({ key, channel }) => (
                  <label
                    key={key}
                    htmlFor={`preference-${key}`}
                    className="flex min-h-8 items-center justify-center"
                  >
                    <span className="sr-only">
                      {t(group.label)} · {channel}
                    </span>
                    <Checkbox
                      id={`preference-${key}`}
                      checked={values[key]}
                      onCheckedChange={(checked) => {
                        setDraft((d) => ({ ...d, [key]: checked }));
                        setSaved(false);
                      }}
                    />
                  </label>
                ))}
              </div>
            ))}
          </fieldset>
          <p className="mt-3 text-xs text-muted-foreground">
            {t("notifications.emailDisabledByDefault")}
          </p>
          <div className="mt-4 flex items-center justify-end gap-3">
            {saved && (
              <p role="status" className="text-sm">
                {t("notifications.preferencesSaved")}
              </p>
            )}
            <Button
              type="submit"
              size="sm"
              loading={state?.saving}
              disabled={state?.loading || !Object.keys(draft).length}
            >
              {t("notifications.savePreferences")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
