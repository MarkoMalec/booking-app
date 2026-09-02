import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireBusinessPermission } from "~/lib/api/authorization";
import {
  assetFinalizeRequestSchema,
  assetRemoveRequestSchema,
  assetUploadRequestSchema,
} from "~/lib/storage/contracts";
import {
  ASSET_PERMISSIONS,
  createAssetUploadUrl,
  finalizeAssetUpload,
  removeAsset,
  type AssetOperation,
} from "~/lib/storage/service";

/**
 * Storage writes for business logos and worker photos.
 *
 * POST signs an upload URL, the browser PUTs the file straight to Supabase, and
 * PUT here records the result. Keeping the bytes off this route sidesteps the
 * platform body limit and means an upload costs the app one small JSON call.
 */

async function readBody(request: NextRequest) {
  try {
    return (await request.json()) as unknown;
  } catch {
    return null;
  }
}

function invalid(issues: unknown) {
  return NextResponse.json(
    { error: "Neispravan zahtjev.", issues },
    { status: 400 },
  );
}

function respond(result: AssetOperation) {
  return result.ok
    ? NextResponse.json({ url: result.url })
    : NextResponse.json({ error: result.error }, { status: result.status });
}

export async function POST(request: NextRequest) {
  const body = await readBody(request);
  const parsed = assetUploadRequestSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error.flatten());

  const { kind } = parsed.data;
  const access = await requireBusinessPermission(ASSET_PERMISSIONS[kind]);
  if (!access.ok) return access.response;

  const result = await createAssetUploadUrl({
    kind,
    businessId: access.context.business.id,
    targetId: parsed.data.targetId,
    contentType: parsed.data.contentType,
  });
  if (!result.ok) return respond(result);

  return NextResponse.json(result.upload);
}

export async function PUT(request: NextRequest) {
  const body = await readBody(request);
  const parsed = assetFinalizeRequestSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error.flatten());

  const { kind } = parsed.data;
  const access = await requireBusinessPermission(ASSET_PERMISSIONS[kind]);
  if (!access.ok) return access.response;

  return respond(
    await finalizeAssetUpload({
      kind,
      businessId: access.context.business.id,
      targetId: parsed.data.targetId,
      path: parsed.data.path,
    }),
  );
}

export async function DELETE(request: NextRequest) {
  const body = await readBody(request);
  const parsed = assetRemoveRequestSchema.safeParse(body);
  if (!parsed.success) return invalid(parsed.error.flatten());

  const { kind } = parsed.data;
  const access = await requireBusinessPermission(ASSET_PERMISSIONS[kind]);
  if (!access.ok) return access.response;

  return respond(
    await removeAsset({
      kind,
      businessId: access.context.business.id,
      targetId: parsed.data.targetId,
    }),
  );
}
