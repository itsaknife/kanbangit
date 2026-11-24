"use client";
import { useTranslation } from "@/providers/LanguageProvider";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/utils";
import { FormHeader } from "./FormHeader";

interface ModalProps {
  open: boolean;
  title: ReactNode;
  context?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  size?: "sm" | "lg";
}

export function Modal({ open, title, context, onClose, children, size = "lg" }: ModalProps) {
  const t = useTranslation();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 grid min-w-0 max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)]",
            size === "sm" ? "max-w-lg" : "max-w-4xl",
            "-translate-x-1/2 -translate-y-1/2 overflow-x-hidden overflow-y-auto rounded-xl border bg-background shadow-lg",
            "focus:outline-none",
          )}
        >
          <DialogPrimitive.Close
            onClick={onClose}
            aria-label={t("common.close")}
            className="absolute right-4 top-3 z-10 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
          <DialogPrimitive.Title className="min-w-0 border-b px-5 py-3 pr-14 text-base font-semibold">
            {context ? (
              <FormHeader context={context} title={typeof title === "string" ? t(title) : title} />
            ) : typeof title === "string" ? (
              t(title)
            ) : (
              title
            )}
          </DialogPrimitive.Title>
          <div className="min-w-0 px-5 py-5 sm:px-6">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
