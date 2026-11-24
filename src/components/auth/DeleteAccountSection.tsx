"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, ErrorMessage, Input, Modal, Select, Spinner } from "@/components/ui";
import { useTranslation } from "@/providers/LanguageProvider";
import { useAccountDeletionStore } from "@/stores/account-deletion.store";
import type { AccountDeletionDecision } from "@/types/account-deletion.types";

export function DeleteAccountSection({ login }: { login: string }) {
  const t = useTranslation();
  const state = useAccountDeletionStore();
  const [open, setOpen] = useState(false),
    [confirmation, setConfirmation] = useState("");
  const [decisions, setDecisions] = useState<Record<string, AccountDeletionDecision>>({});
  const valid =
    state.loaded &&
    confirmation === login &&
    state.projects.every((p) => {
      const d = decisions[p.id];
      return d?.action === "DELETE"
        ? d.projectName === p.name
        : d?.action === "TRANSFER" && p.successors.some((s) => s.id === d.successorId);
    });
  return (
    <section id="delete-account" className="scroll-mt-6 space-y-3 border-t pt-6">
      <h2 className="text-sm font-semibold text-destructive">{t("auth.dangerZone")}</h2>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
        <p className="max-w-xl text-sm text-muted-foreground">
          {t("auth.deleteAccountDescription")}
        </p>
        <Button
          variant="danger-outline"
          size="sm"
          onClick={() => {
            setConfirmation("");
            setDecisions({});
            setOpen(true);
            void state.load();
          }}
        >
          <Trash2 className="size-3.5" />
          {t("auth.deleteAccount")}
        </Button>
      </div>
      <Modal
        open={open}
        context={login}
        title={t("auth.deleteAccount")}
        onClose={() => {
          if (!state.busy) setOpen(false);
        }}
      >
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!valid || state.busy) return;
            const success = await state.remove({
              confirmation,
              projects: state.projects.map((p) => decisions[p.id]),
            });
            if (success) window.location.replace("/login");
          }}
        >
          <p className="text-sm text-destructive">{t("auth.deleteAccountWarning")}</p>
          {state.loading && <Spinner />}
          <fieldset disabled={state.busy || state.loading} className="space-y-4">
            <div className="grid items-start gap-3 sm:grid-cols-2">
              {state.projects.map((p) => {
                const decision = decisions[p.id];
                const update = (patch: Partial<AccountDeletionDecision>) =>
                  setDecisions((current) => ({
                    ...current,
                    [p.id]: {
                      ...(current[p.id] ?? { projectId: p.id, action: "TRANSFER" }),
                      ...patch,
                    },
                  }));
                return (
                  <div key={p.id} className="min-w-0 space-y-2.5 rounded-md border p-3">
                    <p className="break-all text-sm font-medium">{p.name}</p>
                    <div className="grid gap-2.5">
                      <Select
                        aria-label={`${t("auth.projectDisposition")} — ${p.name}`}
                        className="h-9 text-xs shadow-none"
                        value={decision?.action ?? ""}
                        placeholder={t("auth.chooseDisposition")}
                        onChange={(value) =>
                          update({
                            action: value as "TRANSFER" | "DELETE",
                            successorId: undefined,
                            projectName: undefined,
                          })
                        }
                        options={[
                          { value: "TRANSFER", label: t("auth.keepProjectTransfer") },
                          { value: "DELETE", label: t("auth.deleteProjectData") },
                        ]}
                      />
                      {decision?.action === "TRANSFER" && (
                        <Select
                          label={t("auth.newOwner")}
                          value={decision.successorId ?? ""}
                          placeholder={t("auth.chooseNewOwner")}
                          onChange={(successorId) => update({ successorId })}
                          options={p.successors.map((s) => ({ value: s.id, label: s.name }))}
                        />
                      )}
                      {decision?.action === "DELETE" && (
                        <Input
                          label={t("auth.confirmProjectName")}
                          value={decision.projectName ?? ""}
                          autoComplete="off"
                          onChange={(e) => update({ projectName: e.target.value })}
                        />
                      )}
                    </div>
                    {decision?.action === "TRANSFER" && !p.successors.length && (
                      <p className="text-xs text-destructive">{t("auth.noSuccessor")}</p>
                    )}
                  </div>
                );
              })}
            </div>
            <Input
              label={t("auth.confirmAccountLogin", { login })}
              value={confirmation}
              autoComplete="off"
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </fieldset>
          {state.error && <ErrorMessage message={state.error} />}
          <div className="flex justify-end gap-2">
            {!state.loaded && !state.loading && (
              <Button variant="secondary" onClick={() => void state.load()}>
                {t("common.retry")}
              </Button>
            )}
            <Button variant="secondary" disabled={state.busy} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" variant="danger" loading={state.busy} disabled={!valid}>
              {t("auth.confirmDeleteAccount")}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
