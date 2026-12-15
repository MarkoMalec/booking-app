"use client";

import { useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { buttonVariants } from "~/components/ui/button";

/**
 * The one confirmation for consequential actions. Controlled by `open`, so it
 * can confirm a select change as easily as a button click. The dialog stays
 * open while `onConfirm` runs, and closes only when it resolves.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = false,
  confirmDisabled = false,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  /** Keeps the confirm button off, e.g. until a name is typed. */
  confirmDisabled?: boolean;
  onConfirm: () => void | Promise<void>;
  /** Extra fields between the text and the buttons, e.g. an optional note. */
  children?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Odustani</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy || confirmDisabled}
            className={buttonVariants({
              variant: destructive ? "destructive" : "default",
            })}
            onClick={async (event) => {
              event.preventDefault();
              setBusy(true);
              try {
                await onConfirm();
                onOpenChange(false);
              } catch {
                // A rejected confirm keeps the dialog open; the caller shows why.
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
