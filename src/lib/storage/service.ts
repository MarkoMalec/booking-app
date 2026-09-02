import "server-only";

import { prisma } from "~/lib/prisma";
import { PERMISSIONS, type Permission } from "~/lib/authorization/permissions";
import {
  supabaseSecretClient,
  supabaseStorageUrl,
} from "~/lib/supabase/server";
import {
  ASSET_BUCKET,
  ASSET_CACHE_CONTROL,
  ASSET_DEFINITIONS,
  AssetPathError,
  assetPath,
  assetSiblingPaths,
  publicAssetUrl,
  type AssetContentType,
  type AssetKind,
} from "./assets.ts";

/**
 * Server half of the storage context: it decides who may write which asset,
 * turns a (kind, id) pair into a path, and hands the browser a short-lived
 * signed upload URL. Bytes never pass through the app — only the permission
 * check and the resulting URL do.
 */

export type AssetOperation =
  | { ok: true; url: string | null }
  | { ok: false; error: string; status: number };

/** What a caller must hold to write each kind. */
export const ASSET_PERMISSIONS: Record<AssetKind, Permission> = {
  businessLogo: PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  workerAvatar: PERMISSIONS.WORKERS_MANAGE,
};

interface ResolvedTarget {
  targetId: string | null;
  /** Set for kinds whose URL lands on a related record. */
  userId?: string;
}

/**
 * Proves the target exists *inside the authenticated business* before its id
 * ever reaches a storage path. Without this a valid session could aim an
 * upload at another tenant's worker.
 */
async function resolveTarget(
  kind: AssetKind,
  businessId: string,
  targetId: string | null,
): Promise<ResolvedTarget | null> {
  switch (kind) {
    case "businessLogo": {
      const settings = await prisma.businessSettings.findUnique({
        where: { businessId },
        select: { businessId: true },
      });
      return settings ? { targetId: null } : null;
    }
    case "workerAvatar": {
      const workerId = Number(targetId);
      if (!Number.isInteger(workerId)) return null;
      const worker = await prisma.worker.findFirst({
        where: { id: workerId, businessId },
        select: { id: true, userId: true },
      });
      return worker
        ? { targetId: String(worker.id), userId: worker.userId }
        : null;
    }
  }
}

/** Writes the finished URL wherever that kind of asset is read back from. */
async function persistAssetUrl(
  kind: AssetKind,
  businessId: string,
  target: ResolvedTarget,
  url: string | null,
) {
  switch (kind) {
    case "businessLogo":
      await prisma.businessSettings.update({
        where: { businessId },
        data: { brandLogoUrl: url },
      });
      return;
    case "workerAvatar":
      if (!target.userId) return;
      await prisma.user.update({
        where: { id: target.userId },
        data: { image: url },
      });
      return;
  }
}

function unavailable(): AssetOperation {
  return {
    ok: false,
    error: "Pohrana datoteka trenutačno nije dostupna.",
    status: 503,
  };
}

function missingTarget(kind: AssetKind): AssetOperation {
  return {
    ok: false,
    error: `Nije pronađen zapis za ${ASSET_DEFINITIONS[kind].label}.`,
    status: 404,
  };
}

export interface SignedAssetUpload {
  path: string;
  token: string;
  /** Where the object will be readable once the upload finishes. */
  publicUrl: string;
}

/**
 * Signs a one-shot upload URL for the derived path. `upsert` keeps the path
 * stable across replacements, which is what makes the bucket layout readable;
 * the cache stamp added at finalize time is what keeps the CDN honest.
 */
export async function createAssetUploadUrl(input: {
  kind: AssetKind;
  businessId: string;
  targetId?: string | null;
  contentType: AssetContentType;
}): Promise<AssetOperation & { upload?: SignedAssetUpload }> {
  const supabase = supabaseSecretClient();
  const storageUrl = supabaseStorageUrl();
  if (!supabase || !storageUrl) return unavailable();

  const target = await resolveTarget(
    input.kind,
    input.businessId,
    input.targetId ?? null,
  );
  if (!target) return missingTarget(input.kind);

  let path: string;
  try {
    path = assetPath(
      input.kind,
      { businessId: input.businessId, targetId: target.targetId },
      input.contentType,
    );
  } catch (error) {
    if (error instanceof AssetPathError) {
      return { ok: false, error: error.message, status: 400 };
    }
    throw error;
  }

  const { data, error } = await supabase.storage
    .from(ASSET_BUCKET)
    .createSignedUploadUrl(path, { upsert: true });

  if (error || !data) {
    return {
      ok: false,
      error: "Nije moguće pripremiti prijenos datoteke.",
      status: 502,
    };
  }

  return {
    ok: true,
    url: null,
    upload: {
      path: data.path,
      token: data.token,
      publicUrl: publicAssetUrl(storageUrl, data.path),
    },
  };
}

/**
 * Called once the browser's upload succeeded: drops the same asset stored under
 * a different extension, stamps the URL and saves it.
 */
export async function finalizeAssetUpload(input: {
  kind: AssetKind;
  businessId: string;
  targetId?: string | null;
  path: string;
}): Promise<AssetOperation> {
  const supabase = supabaseSecretClient();
  const storageUrl = supabaseStorageUrl();
  if (!supabase || !storageUrl) return unavailable();

  const target = await resolveTarget(
    input.kind,
    input.businessId,
    input.targetId ?? null,
  );
  if (!target) return missingTarget(input.kind);

  const scope = { businessId: input.businessId, targetId: target.targetId };
  const siblings = assetSiblingPaths(input.kind, scope);

  // The client reports the path it uploaded to, so it is only accepted when it
  // is one this business could legitimately have been handed.
  if (!siblings.includes(input.path)) {
    return { ok: false, error: "Neispravna putanja datoteke.", status: 400 };
  }

  const stale = siblings.filter((candidate) => candidate !== input.path);
  if (stale.length) await supabase.storage.from(ASSET_BUCKET).remove(stale);

  const url = publicAssetUrl(storageUrl, input.path, Date.now());
  await persistAssetUrl(input.kind, input.businessId, target, url);

  return { ok: true, url };
}

/** Removes every stored variant of an asset and clears the column. */
export async function removeAsset(input: {
  kind: AssetKind;
  businessId: string;
  targetId?: string | null;
}): Promise<AssetOperation> {
  const supabase = supabaseSecretClient();
  if (!supabase) return unavailable();

  const target = await resolveTarget(
    input.kind,
    input.businessId,
    input.targetId ?? null,
  );
  if (!target) return missingTarget(input.kind);

  await supabase.storage.from(ASSET_BUCKET).remove(
    assetSiblingPaths(input.kind, {
      businessId: input.businessId,
      targetId: target.targetId,
    }),
  );
  await persistAssetUrl(input.kind, input.businessId, target, null);

  return { ok: true, url: null };
}

export { ASSET_CACHE_CONTROL };
