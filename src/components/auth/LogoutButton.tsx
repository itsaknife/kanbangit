"use client";
import { useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { Button, ErrorMessage, Modal } from "@/components/ui";
import { useAuth } from "@/hooks";
import { useTranslation } from "@/providers/LanguageProvider";
import { getErrorMessage } from "@/utils";

export function LogoutButton({
  label,
  disabled = false,
}: { label?: string; disabled?: boolean } = {}) {
  const t = useTranslation();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  return (
    <>
      <Button
        variant={label ? "secondary" : "ghost"}
        size={label ? "md" : "icon"}
        disabled={disabled}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label={label || t("common.signOut")}
        title={label || t("common.signOut")}
        className={label ? undefined : "text-red-500 hover:bg-red-500/10 hover:text-red-600"}
      >
        <LogOut className="size-3.5" />
        {label}
      </Button>
      <Modal
        size="sm"
        open={open}
        title={t("common.signOut")}
        onClose={() => {
          if (!pending.current) setOpen(false);
        }}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("auth.confirmSignOutDescription")}</p>
          {error && <ErrorMessage message={error} />}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                if (pending.current) return;
                pending.current = true;
                setBusy(true);
                setError(null);
                try {
                  await logout();
                  setOpen(false);
                } catch (e) {
                  setError(getErrorMessage(e));
                } finally {
                  pending.current = false;
                  setBusy(false);
                }
              }}
            >
              <LogOut className="size-3.5" />
              {t("common.signOut")}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
