"use client";

import * as React from "react";
import { useDropzone } from "react-dropzone";
import { ImageUp, Loader2, Trash2, UploadCloud } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger,
} from "~/components/ui/responsive-modal";
import { useAssetUpload } from "~/lib/hooks/useAssetUpload";
import {
  ASSET_CONTENT_TYPES,
  MAX_ASSET_BYTES,
  type AssetKind,
} from "~/lib/storage/assets";
import { cn } from "~/lib/utils";

/**
 * Drop-anywhere image upload. The caller supplies its own trigger, so the same
 * dialog serves an avatar, a logo tile or a plain button:
 *
 *   <ImageUploadDialog kind="workerAvatar" targetId={workerId} currentUrl={image}>
 *     <Avatar>…</Avatar>
 *   </ImageUploadDialog>
 *
 * The picked file is previewed locally and only sent when the user confirms, so
 * a misdrop costs nothing. `useAssetUpload` handles the upload and saves the URL.
 */

const ACCEPT = Object.fromEntries(
  Object.keys(ASSET_CONTENT_TYPES).map((type) => [type, []]),
);

const MAX_MB = Math.round(MAX_ASSET_BYTES / (1024 * 1024));

interface ImageUploadDialogProps {
  kind: AssetKind;
  targetId?: string | number | null;
  currentUrl?: string | null;
  title?: string;
  description?: string;
  previewClassName?: string;
  onUploaded?: (url: string) => void;
  onRemoved?: () => void;
  children: React.ReactNode;
}

export function ImageUploadDialog({
  kind,
  targetId,
  currentUrl,
  title = "Prijenos slike",
  description,
  previewClassName,
  onUploaded,
  onRemoved,
  children,
}: ImageUploadDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [rejection, setRejection] = React.useState<string | null>(null);

  const asset = useAssetUpload(kind, targetId, { onUploaded, onRemoved });

  // Derived during render so there is no second pass, then revoked on cleanup:
  // each picked file mints an object URL that leaks until it is released.
  const previewUrl = React.useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  React.useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    isDragReject,
    open: browse,
  } = useDropzone({
    accept: ACCEPT,
    maxSize: MAX_ASSET_BYTES,
    multiple: false,
    noClick: true,
    noKeyboard: true,
    disabled: asset.isBusy,
    onDrop: (accepted, rejections) => {
      const picked = accepted[0];
      if (picked) {
        setRejection(null);
        setFile(picked);
        return;
      }
      const code = rejections[0]?.errors[0]?.code;
      setRejection(
        code === "file-too-large"
          ? `Slika je veća od ${MAX_MB} MB.`
          : code === "too-many-files"
            ? "Odaberite samo jednu sliku."
            : "Podržani su JPG, PNG i WebP.",
      );
    },
  });

  function reset() {
    setFile(null);
    setRejection(null);
  }

  function onOpenChange(next: boolean) {
    if (!next && asset.isBusy) return;
    if (!next) reset();
    setOpen(next);
  }

  async function confirm() {
    if (!file) return;
    const url = await asset.upload(file);
    if (!url) return;
    reset();
    setOpen(false);
  }

  async function remove() {
    if (!(await asset.remove())) return;
    reset();
    setOpen(false);
  }

  const shownUrl = previewUrl ?? currentUrl ?? null;

  return (
    <ResponsiveModal open={open} onOpenChange={onOpenChange}>
      <ResponsiveModalTrigger asChild>{children}</ResponsiveModalTrigger>
      <ResponsiveModalContent side="bottom" className="lg:max-w-md">
        <ResponsiveModalHeader>
          <ResponsiveModalTitle>{title}</ResponsiveModalTitle>
          <ResponsiveModalDescription>
            {description ?? `JPG, PNG ili WebP, najviše ${MAX_MB} MB.`}
          </ResponsiveModalDescription>
        </ResponsiveModalHeader>

        <div
          {...getRootProps({
            className: cn(
              "mt-2 flex flex-col items-center gap-4 rounded-xl border border-dashed p-6 text-center transition-colors",
              isDragActive && !isDragReject && "border-primary bg-primary/5",
              isDragReject && "border-destructive bg-destructive/5",
              asset.isBusy && "pointer-events-none opacity-60",
            ),
          })}
        >
          <input {...getInputProps()} />

          {shownUrl ? (
            <img
              src={shownUrl}
              alt="Pregled slike"
              className={cn(
                "size-32 rounded-lg border object-cover",
                previewClassName,
              )}
            />
          ) : (
            <div
              className={cn(
                "flex size-32 items-center justify-center rounded-lg border bg-muted text-muted-foreground",
                previewClassName,
              )}
            >
              <ImageUp className="size-8" />
            </div>
          )}

          <div className="space-y-1">
            <p className="text-sm font-medium">
              {file ? file.name : "Povucite sliku ovdje"}
            </p>
            <p className="text-xs text-muted-foreground">
              {file ? "Spremno za prijenos." : "ili je odaberite s uređaja"}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={browse}
            disabled={asset.isBusy}
          >
            <UploadCloud className="mr-2 size-4" />
            Odaberi sliku
          </Button>
        </div>

        {rejection && (
          <p className="text-sm text-destructive" role="alert">
            {rejection}
          </p>
        )}

        <ResponsiveModalFooter className="mt-4 gap-2 sm:gap-0">
          {currentUrl && !file && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => void remove()}
              disabled={asset.isBusy}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
            >
              {asset.isRemoving ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 size-4" />
              )}
              Ukloni
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={asset.isBusy}
          >
            Odustani
          </Button>
          <Button
            type="button"
            onClick={() => void confirm()}
            disabled={!file || asset.isBusy}
          >
            {asset.isUploading && (
              <Loader2 className="mr-2 size-4 animate-spin" />
            )}
            Spremi
          </Button>
        </ResponsiveModalFooter>
      </ResponsiveModalContent>
    </ResponsiveModal>
  );
}
