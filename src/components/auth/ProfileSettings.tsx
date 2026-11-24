"use client";
import { useTranslation } from "@/providers/LanguageProvider";
import { useEffect, useState, type FormEvent } from "react";
import { Avatar, Button, Input } from "@/components/ui";
import { useAuth } from "@/hooks";
import { useProfileStore } from "@/stores/profile.store";
import type { User } from "@/types";

export function ProfileSettings({ user }: { user: User }) {
  const t = useTranslation();
  const { updateUser } = useAuth();
  const [name, setName] = useState(user.displayName ?? "");
  const [avatar, setAvatar] = useState(user.customAvatarUrl ?? "");
  const [file, setFile] = useState<File>();
  const [fileError, setFileError] = useState("");
  const [filePreview, setFilePreview] = useState("");
  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview);
    };
  }, [filePreview]);
  const [failedAvatar, setFailedAvatar] = useState("");
  const [saved, setSaved] = useState(false);
  const busy = useProfileStore((s) => s.busy);
  const error = useProfileStore((s) => s.error);
  const save = useProfileStore((s) => s.save);
  const preview = (file && filePreview) || avatar || user.avatarUrl;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaved(false);
    try {
      const updated = await save(
        {
          displayName: name.trim() || null,
          customAvatarUrl: avatar ? undefined : null,
        },
        file,
      );
      setAvatar(updated.customAvatarUrl ?? "");
      setFile(undefined);
      updateUser(updated);
      setSaved(true);
    } catch {
      /* Store renders the request error; keep the form values. */
    }
  };
  return (
    <form
      className="overflow-hidden rounded-lg border bg-card"
      onSubmit={submit}
      onChange={() => setSaved(false)}
    >
      <div className="space-y-5 p-5 sm:p-6">
        <p className="text-sm text-muted-foreground">
          {t("auth.customizeYourKanbanGitNameAndAvatarYour")}
        </p>
        <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-4">
          <Avatar
            src={failedAvatar === preview ? user.avatarUrl : preview}
            alt={name || user.login}
            size={56}
            unoptimized
            onError={() => setFailedAvatar(preview)}
          />
          <div>
            <p className="font-medium">{name.trim() || user.name || user.login}</p>
            <p className="text-sm text-muted-foreground">@{user.login}</p>
          </div>
        </div>
        <Input
          id="profile-name"
          label={t("auth.displayName")}
          placeholder={user.name || user.login}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={busy}
        />
        <Input
          id="profile-avatar"
          label={t("auth.uploadAvatar")}
          type="file"
          className="text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-input file:bg-muted file:px-3 file:py-0.5 file:text-xs file:font-medium file:text-foreground hover:file:bg-accent disabled:file:cursor-not-allowed"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const selected = e.target.files?.[0];
            setFileError("");
            if (!selected) return;
            if (
              !["image/png", "image/jpeg", "image/webp"].includes(selected.type) ||
              selected.size > 2 * 1024 * 1024
            ) {
              setFileError("auth.chooseAPNGJPEGOrWebPImage");
              e.target.value = "";
              return;
            }
            setFile(selected);
            setFilePreview(URL.createObjectURL(selected));
          }}
          disabled={busy}
        />
        <p className="text-xs text-muted-foreground">{t("auth.pngJPEGOrWebPUpTo2")}</p>
        {fileError && (
          <p role="alert" className="text-sm text-destructive">
            {t(fileError)}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t(error)}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
            {t("auth.profileSaved")}
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t bg-muted/25 p-4">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            setName("");
            setAvatar("");
            setFile(undefined);
            setFileError("");
          }}
        >
          {t("auth.useGitHubProfile")}
        </Button>
        <Button type="submit" loading={busy}>
          {t("common.saveChanges")}
        </Button>
      </div>
    </form>
  );
}
