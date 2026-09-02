import { z } from "zod";
import {
  MAX_ASSET_BYTES,
  isAssetContentType,
  isAssetKind,
  type AssetContentType,
  type AssetKind,
} from "./assets.ts";

/** Request bodies for `/api/admin/storage/assets`, shared by hook and route. */

const kind = z.custom<AssetKind>(isAssetKind, {
  message: "Nepoznata vrsta datoteke.",
});
const targetId = z.string().trim().min(1).max(64).optional();

export const assetUploadRequestSchema = z
  .object({
    kind,
    targetId,
    contentType: z.custom<AssetContentType>(isAssetContentType, {
      message: "Podržani su JPG, PNG i WebP.",
    }),
    size: z
      .number()
      .int()
      .positive()
      .max(MAX_ASSET_BYTES, "Datoteka je veća od 2 MB."),
  })
  .strict();

export const assetFinalizeRequestSchema = z
  .object({ kind, targetId, path: z.string().trim().min(1).max(400) })
  .strict();

export const assetRemoveRequestSchema = z.object({ kind, targetId }).strict();
