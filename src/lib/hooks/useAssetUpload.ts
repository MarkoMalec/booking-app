"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { supabaseBrowserClient } from "~/lib/supabase/browser";
import {
  ASSET_BUCKET,
  ASSET_CACHE_CONTROL,
  ASSET_DEFINITIONS,
  MAX_ASSET_BYTES,
  isAssetContentType,
  type AssetKind,
} from "~/lib/storage/assets";

/**
 * Uploading an image from anywhere in the dashboard:
 *
 *   const logo = useAssetUpload("businessLogo");
 *   await logo.upload(file);
 *
 *   const avatar = useAssetUpload("workerAvatar", worker.id);
 *   await avatar.upload(file);
 *   await avatar.remove();
 *
 * `upload` resolves to the public URL and the URL is already saved on the
 * matching record, so a caller usually needs nothing but the returned value for
 * an optimistic preview. Errors are toasted in Croatian and returned as `null`
 * — callers never have to try/catch.
 */

const ENDPOINT = "/api/admin/storage/assets";

interface UseAssetUploadOptions {
  /** Re-render server components once the URL is saved. Default `true`. */
  refresh?: boolean;
  onUploaded?: (url: string) => void;
  onRemoved?: () => void;
}

interface SignedUpload {
  path: string;
  token: string;
  publicUrl: string;
}

async function postJson<T>(method: string, body: unknown): Promise<T> {
  const response = await fetch(ENDPOINT, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => null)) as
    (T & { error?: string }) | null;

  if (!response.ok || data?.error) {
    throw new Error(data?.error ?? "Prijenos datoteke nije uspio.");
  }
  return data as T;
}

export function useAssetUpload(
  kind: AssetKind,
  targetId?: string | number | null,
  options: UseAssetUploadOptions = {},
) {
  const { refresh = true, onUploaded, onRemoved } = options;
  const router = useRouter();
  const [isUploading, setIsUploading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const target = targetId == null ? undefined : String(targetId);
  const label = ASSET_DEFINITIONS[kind].label;

  const upload = useCallback(
    async (file: File): Promise<string | null> => {
      // Checked here as well as in the bucket so the user hears about a wrong
      // file before it is sent, not after two round-trips.
      if (!isAssetContentType(file.type)) {
        toast.error("Podržani su JPG, PNG i WebP.");
        return null;
      }
      if (file.size > MAX_ASSET_BYTES) {
        toast.error("Datoteka je veća od 2 MB.");
        return null;
      }

      const supabase = supabaseBrowserClient();
      if (!supabase) {
        toast.error("Pohrana datoteka trenutačno nije dostupna.");
        return null;
      }

      setIsUploading(true);
      try {
        const signed = await postJson<SignedUpload>("POST", {
          kind,
          targetId: target,
          contentType: file.type,
          size: file.size,
        });

        const { error } = await supabase.storage
          .from(ASSET_BUCKET)
          .uploadToSignedUrl(signed.path, signed.token, file, {
            contentType: file.type,
            cacheControl: ASSET_CACHE_CONTROL,
          });
        if (error) throw new Error(`Prijenos datoteke nije uspio (${label}).`);

        const { url } = await postJson<{ url: string }>("PUT", {
          kind,
          targetId: target,
          path: signed.path,
        });

        onUploaded?.(url);
        if (refresh) router.refresh();
        return url;
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Prijenos nije uspio.",
        );
        return null;
      } finally {
        setIsUploading(false);
      }
    },
    [kind, target, label, refresh, onUploaded, router],
  );

  const remove = useCallback(async (): Promise<boolean> => {
    setIsRemoving(true);
    try {
      await postJson("DELETE", { kind, targetId: target });
      onRemoved?.();
      if (refresh) router.refresh();
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Brisanje nije uspjelo.",
      );
      return false;
    } finally {
      setIsRemoving(false);
    }
  }, [kind, target, refresh, onRemoved, router]);

  return {
    upload,
    remove,
    isUploading,
    isRemoving,
    isBusy: isUploading || isRemoving,
    maxBytes: MAX_ASSET_BYTES,
    /** Ready for a file input's `accept`. */
    accept: "image/jpeg,image/png,image/webp",
  };
}
