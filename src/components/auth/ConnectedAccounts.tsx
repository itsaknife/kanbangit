"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ROUTES } from "@/constants";
import { useIdentitiesStore } from "@/stores/identities.store";
import { Button, ErrorMessage, Modal } from "@/components/ui";
import { env } from "@/config/env";
import { useAuth } from "@/hooks";
import type { IdentityProvider } from "@/services/identity.service";
import { identityErrorMessage } from "@/utils/identityError";
import { ProviderIcon } from "./ProviderIcon";
export function ConnectedAccounts() {
  const t = useTranslation();
  const { data, loading, error, load, link, unlink } = useIdentitiesStore();
  const { updateUser } = useAuth();
  const callbackError = useSearchParams().get("error");
  const callbackMessage = identityErrorMessage(callbackError);
  const linked = useSearchParams().get("result") === "ACCOUNT_LINK_SUCCESS";
  const [removing, setRemoving] = useState<IdentityProvider | null>(null);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <section id="connections" className="space-y-4">
      <h2 className="text-base font-semibold">{t("auth.connectedAccounts")}</h2>
      {callbackMessage && <ErrorMessage message={t(callbackMessage)} />}
      {callbackMessage && (
        <Link href={ROUTES.login} className="text-sm underline">
          {t("auth.backToSignIn")}
        </Link>
      )}
      {linked && (
        <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
          {t("auth.accountConnectedSuccessfully")}
        </p>
      )}
      {error && <ErrorMessage message={t(error)} onRetry={load} />}
      <div className="divide-y rounded-lg border">
        {(["GOOGLE", "GITHUB"] as const).map((provider) => {
          const identity = data.find((i) => i.provider === provider);
          return (
            <div key={provider} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center">
                  <ProviderIcon provider={provider} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {provider === "GOOGLE" ? "Google" : "GitHub"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {identity?.email ?? identity?.login ?? t("auth.notConnected")}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {identity?.needsReauth && (
                  <span className="hidden text-xs text-amber-600 sm:inline dark:text-amber-400">
                    {t("auth.githubReconnectRequired")}
                  </span>
                )}
                {identity ? (
                  <>
                    {provider === "GITHUB" && !identity.needsReauth && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={loading}
                        onClick={async () => {
                          try {
                            window.location.assign(new URL(await link(provider), env.apiUrl).href);
                          } catch {
                            /* store displays error */
                          }
                        }}
                      >
                        {t("auth.reconnectGitHub")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={loading || (provider !== "GITHUB" && data.length <= 1)}
                      onClick={() => {
                        if (identity.needsReauth && provider === "GITHUB") {
                          void link(provider)
                            .then((path) => {
                              window.location.assign(new URL(path, env.apiUrl).href);
                            })
                            .catch(() => undefined);
                        } else {
                          setRemoving(provider);
                        }
                      }}
                    >
                      {identity.needsReauth && provider === "GITHUB"
                        ? t("auth.reconnectGitHub")
                        : t("auth.disconnect")}
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={loading}
                    onClick={async () => {
                      try {
                        window.location.assign(new URL(await link(provider), env.apiUrl).href);
                      } catch {
                        /* store displays error */
                      }
                    }}
                  >
                    {t("common.connect")}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <Modal
        open={!!removing}
        title={t("auth.disconnectAccount")}
        onClose={() => {
          if (!loading) setRemoving(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          {t("auth.disconnectingGitHubPausesSyncOperationsThatRequire")}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" disabled={loading} onClick={() => setRemoving(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            loading={loading}
            onClick={async () => {
              if (!removing) return;
              try {
                updateUser(await unlink(removing));
                setRemoving(null);
              } catch {
                /* store displays error */
              }
            }}
          >
            {t("auth.disconnect")}
          </Button>
        </div>
      </Modal>
    </section>
  );
}
