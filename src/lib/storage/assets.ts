/**
 * The single source of truth for what lives in Supabase Storage and where.
 *
 * Every asset the app stores is declared here once. Callers never build a
 * storage path by hand: they name a kind (`businessLogo`) plus the id it hangs
 * off, and the layout below decides the rest. That keeps the bucket tidy, makes
 * a rename a one-line change, and — because the server always derives the path
 * from the *authenticated* business — makes it impossible for a client to write
 * into another tenant's folder.
 *
 * Bucket layout:
 *
 *   public-assets/
 *   └── businesses/{businessId}/
 *       ├── logo.webp
 *       └── employees/{workerId}/avatar.webp
 *
 * To add a kind: add an entry to `ASSET_DEFINITIONS`, and — if the URL belongs
 * in a column — a case in `lib/storage/service.ts#persistAssetUrl`.
 */

export const ASSET_BUCKET = "public-assets";

/**
 * Mirrors the bucket's own `allowed_mime_types` and `file_size_limit`. Supabase
 * rejects anything outside them regardless, so this copy exists to fail early
 * with a Croatian message instead of a raw storage error.
 */
export const ASSET_CONTENT_TYPES = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
} as const;

export type AssetContentType = keyof typeof ASSET_CONTENT_TYPES;

export const MAX_ASSET_BYTES = 2 * 1024 * 1024;

/** Cache long and hard: freshness comes from the `?v=` stamp, not revalidation. */
export const ASSET_CACHE_CONTROL = "public, max-age=31536000, immutable";

export interface AssetTarget {
  businessId: string;
  /** The record the asset belongs to, for kinds that need one. */
  targetId?: string | null;
}

interface AssetDefinition {
  /** Croatian noun used in user-facing errors. */
  label: string;
  /** Basename inside the directory; the extension follows the content type. */
  fileName: string;
  /** Whether `targetId` is required. */
  scoped: boolean;
  directory: (target: Required<AssetTarget>) => string;
}

export const ASSET_DEFINITIONS = {
  businessLogo: {
    label: "logotip",
    fileName: "logo",
    scoped: false,
    directory: ({ businessId }) => `businesses/${businessId}`,
  },
  workerAvatar: {
    label: "fotografija djelatnika",
    fileName: "avatar",
    scoped: true,
    directory: ({ businessId, targetId }) =>
      `businesses/${businessId}/employees/${targetId}`,
  },
} satisfies Record<string, AssetDefinition>;

export type AssetKind = keyof typeof ASSET_DEFINITIONS;

export const ASSET_KINDS = Object.keys(ASSET_DEFINITIONS) as AssetKind[];

/** `hasOwn`, not `in`: `in` walks the prototype and would accept "toString". */
export function isAssetKind(value: unknown): value is AssetKind {
  return typeof value === "string" && Object.hasOwn(ASSET_DEFINITIONS, value);
}

export function isAssetContentType(value: unknown): value is AssetContentType {
  return typeof value === "string" && Object.hasOwn(ASSET_CONTENT_TYPES, value);
}

/**
 * Ids reach the path builder from request bodies, so they are checked rather
 * than trusted: anything with a slash or a dot could climb out of the tenant
 * folder. cuids and numeric ids both pass.
 */
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export class AssetPathError extends Error {}

export function assetDirectory(kind: AssetKind, target: AssetTarget) {
  const definition = ASSET_DEFINITIONS[kind];
  const { businessId, targetId } = target;

  if (!SAFE_ID.test(businessId)) {
    throw new AssetPathError("Neispravan identifikator poslovanja.");
  }
  if (definition.scoped && !SAFE_ID.test(targetId ?? "")) {
    throw new AssetPathError(
      `Neispravan identifikator za ${definition.label}.`,
    );
  }

  return definition.directory({ businessId, targetId: targetId ?? "" });
}

export function assetPath(
  kind: AssetKind,
  target: AssetTarget,
  contentType: AssetContentType,
) {
  const { fileName } = ASSET_DEFINITIONS[kind];
  return `${assetDirectory(kind, target)}/${fileName}.${ASSET_CONTENT_TYPES[contentType]}`;
}

/**
 * Every path the same asset could occupy. A logo uploaded as PNG and later
 * replaced by a WebP would otherwise leave the PNG behind for good, so a
 * replacement deletes the siblings it did not just write.
 */
export function assetSiblingPaths(kind: AssetKind, target: AssetTarget) {
  const directory = assetDirectory(kind, target);
  const { fileName } = ASSET_DEFINITIONS[kind];
  return Object.values(ASSET_CONTENT_TYPES).map(
    (extension) => `${directory}/${fileName}.${extension}`,
  );
}

/**
 * The bucket is public, so the object is served straight off the CDN with no
 * signing. `version` busts that cache when a stable path gets new bytes.
 */
export function publicAssetUrl(
  supabaseUrl: string,
  path: string,
  version?: number | string,
) {
  const base = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${ASSET_BUCKET}/${path}`;
  return version ? `${base}?v=${version}` : base;
}

/** Recognises our own storage URLs so a replaced asset can be cleaned up. */
export function assetPathFromUrl(supabaseUrl: string, url: string) {
  const prefix = `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${ASSET_BUCKET}/`;
  if (!url.startsWith(prefix)) return null;
  return url.slice(prefix.length).split("?")[0] ?? null;
}
