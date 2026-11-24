"use client";
import { useState } from "react";
import { MoreVertical, Send, Trash2 } from "lucide-react";
import { Button, Popover, PopoverContent, PopoverTrigger } from "@/components/ui";
import { useTranslation } from "@/providers/LanguageProvider";

export function InvitationActions({
  email,
  busy,
  onResend,
  onCancel,
}: {
  email: string;
  busy: boolean;
  onResend: () => Promise<boolean>;
  onCancel: () => void;
}) {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          disabled={busy}
          aria-label={t("invitations.invitationActions", { email })}
          title={t("invitations.actions")}
        >
          <MoreVertical className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" padding="compact" className="w-52">
        <div className="grid gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="justify-start font-normal"
            disabled={busy}
            onClick={async () => {
              setOpen(false);
              await onResend();
            }}
          >
            <Send className="size-3.5" />
            {t("invitations.resendInvitation")}
          </Button>
          <div className="my-0.5 border-t" />
          <Button
            variant="ghost"
            size="sm"
            className="justify-start font-normal text-destructive hover:text-destructive"
            disabled={busy}
            onClick={() => {
              setOpen(false);
              onCancel();
            }}
          >
            <Trash2 className="size-3.5" />
            {t("teams.cancelInvitation")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
