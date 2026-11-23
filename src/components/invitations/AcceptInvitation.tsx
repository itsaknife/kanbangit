"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AuthProvider } from "@/providers/AuthProvider";
import { useAuth } from "@/hooks";
import { Button, ErrorMessage, Spinner, buttonClassName } from "@/components/ui";
import { useInvitationsStore } from "@/stores/invitations.store";
import {
  clearPendingInvitation,
  readPendingInvitation,
  savePendingInvitation,
  type PendingInvitation,
} from "@/utils/pendingInvitation";
import { getErrorMessage } from "@/utils";
import { ROUTES } from "@/constants";

// Capture and scrub before mounting AuthProvider, whose request may redirect an expired session.
export function AcceptInvitation() {
  const t = useTranslation();
  const { projectId, invitationId } = useParams<{ projectId: string; invitationId: string }>();
  const [link, setLink] = useState<PendingInvitation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const url = new URL(window.location.href);
        const token =
          new URLSearchParams(url.hash.slice(1)).get("token") || url.searchParams.get("token");
        // Keep raw tokens out of history, OAuth redirects and subsequent referrers.
        window.history.replaceState(window.history.state, "", window.location.pathname);
        const pending = token
          ? savePendingInvitation(projectId, invitationId, token)
          : readPendingInvitation();
        if (!pending || pending.projectId !== projectId || pending.invitationId !== invitationId)
          throw new Error("invitations.theInvitationLinkIsMissingAToken");
        setLink(pending);
      } catch (e) {
        setError(getErrorMessage(e, "invitations.unableToSaveTheInvitationInThis"));
      } finally {
        setReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, [projectId, invitationId]);
  return (
    <main className="mx-auto w-full max-w-lg space-y-4 px-5 py-16">
      <h1 className="text-xl font-semibold">{t("invitations.projectInvitation")}</h1>
      {!ready && <Spinner />}
      {error && <ErrorMessage message={t(error)} />}
      {ready && link && (
        <AuthProvider>
          <AcceptForm link={link} />
        </AuthProvider>
      )}
    </main>
  );
}
function AcceptForm({ link }: { link: PendingInvitation }) {
  const t = useTranslation();
  const { user, loading, error, logout } = useAuth();
  const router = useRouter();
  const state = useInvitationsStore((s) => s.byProject[link.projectId]);
  const accept = useInvitationsStore((s) => s.accept);
  const [localError, setLocalError] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  if (loading) return <Spinner />;
  if (error) return <ErrorMessage message={getErrorMessage(error)} />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {t("invitations.signInWithAnAccountWhoseVerified")}
      </p>
      {localError && <ErrorMessage message={localError} />}
      {user ? (
        <>
          <p className="text-sm">
            {t("invitations.signedInAs")}
            {user.displayName || user.name || user.login}
          </p>
          {state?.error && <ErrorMessage message={state.error} />}
          <div className="flex flex-wrap gap-2">
            <Button
              loading={state?.busy}
              disabled={accepted}
              onClick={async () => {
                setLocalError(null);
                if (await accept(link.projectId, link.invitationId, link.token)) {
                  setAccepted(true);
                  try {
                    clearPendingInvitation();
                  } catch {
                    setLocalError("invitations.youJoinedTheProjectButTheInvitation");
                    return;
                  }
                  router.replace(ROUTES.board(link.projectId));
                }
              }}
            >
              {t("invitations.acceptInvitation")}
            </Button>
            <Button
              variant="secondary"
              disabled={state?.busy || accepted}
              onClick={async () => {
                try {
                  await logout();
                } catch (e) {
                  setLocalError(getErrorMessage(e));
                }
              }}
            >
              {t("invitations.switchAccount")}
            </Button>
          </div>
        </>
      ) : (
        <Link href={ROUTES.login} className={buttonClassName()}>
          {t("invitations.signInToContinue")}
        </Link>
      )}
      <Button
        variant="ghost"
        size="sm"
        disabled={state?.busy}
        onClick={() => {
          try {
            clearPendingInvitation();
            router.replace(ROUTES.repositories);
          } catch (e) {
            setLocalError(getErrorMessage(e));
          }
        }}
      >
        {t("invitations.dismissInvitation")}
      </Button>
    </div>
  );
}
