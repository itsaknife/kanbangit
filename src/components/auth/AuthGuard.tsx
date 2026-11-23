"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ErrorMessage, Spinner } from "@/components/ui";
import { ROUTES } from "@/constants";
import { useAuth } from "@/hooks";
import { getErrorMessage } from "@/utils";
import { invitationRoute, readPendingInvitation } from "@/utils/pendingInvitation";
import { useState } from "react";

/** Chỉ cho người đã đăng nhập xem nội dung bên trong, người chưa đăng nhập bị đưa về trang login. */
export function AuthGuard({ children }: { children: ReactNode }) {
  const t = useTranslation();
  const { user, loading, error } = useAuth();
  const router = useRouter();
  const [resumeError, setResumeError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!loading && !error && !user) router.replace(ROUTES.login);
    if (!loading && user) {
      Promise.resolve().then(() => {
        if (!active) return;
        try {
          const pending = readPendingInvitation();
          if (pending) {
            const route = invitationRoute(pending.projectId, pending.invitationId);
            if (route) router.replace(route);
          }
        } catch (e) {
          setResumeError(getErrorMessage(e, "auth.unableToRestoreTheInvitationPleaseReopen"));
        }
      });
    }
    return () => {
      active = false;
    };
  }, [loading, error, user, router]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (error) {
    return (
      <div className="mx-auto w-full max-w-md p-6">
        <ErrorMessage message={getErrorMessage(error, t("auth.unableToConnectToTheServer"))} />
      </div>
    );
  }
  if (!user) return null;

  return (
    <>
      {resumeError && <ErrorMessage message={resumeError} />}
      {children}
    </>
  );
}
