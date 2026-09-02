import assert from "node:assert/strict";
import test from "node:test";
import {
  AssetPathError,
  assetPath,
  assetPathFromUrl,
  assetSiblingPaths,
  isAssetContentType,
  isAssetKind,
  publicAssetUrl,
} from "../../src/lib/storage/assets.ts";

const SUPABASE_URL = "https://hqvtlicrgsoyqhlrjdxl.supabase.co";

void test("assets land in the documented per-business folders", () => {
  assert.equal(
    assetPath("businessLogo", { businessId: "biz1" }, "image/webp"),
    "businesses/biz1/logo.webp",
  );
  assert.equal(
    assetPath(
      "workerAvatar",
      { businessId: "biz1", targetId: "7" },
      "image/png",
    ),
    "businesses/biz1/employees/7/avatar.png",
  );
});

void test("a scoped asset without its target id is refused", () => {
  assert.throws(
    () => assetPath("workerAvatar", { businessId: "biz1" }, "image/webp"),
    AssetPathError,
  );
});

void test("ids that could climb out of the tenant folder are refused", () => {
  for (const businessId of ["../other", "biz/1", "biz.1", ""]) {
    assert.throws(
      () => assetPath("businessLogo", { businessId }, "image/webp"),
      AssetPathError,
      businessId,
    );
  }
});

void test("siblings cover every extension the same asset could occupy", () => {
  assert.deepEqual(assetSiblingPaths("businessLogo", { businessId: "biz1" }), [
    "businesses/biz1/logo.webp",
    "businesses/biz1/logo.png",
    "businesses/biz1/logo.jpg",
  ]);
});

void test("the public URL round-trips back to its path", () => {
  const url = publicAssetUrl(SUPABASE_URL, "businesses/biz1/logo.webp", 1234);
  assert.equal(
    url,
    `${SUPABASE_URL}/storage/v1/object/public/public-assets/businesses/biz1/logo.webp?v=1234`,
  );
  assert.equal(
    assetPathFromUrl(SUPABASE_URL, url),
    "businesses/biz1/logo.webp",
  );
  assert.equal(
    assetPathFromUrl(SUPABASE_URL, "https://elsewhere/logo.webp"),
    null,
  );
});

void test("unknown kinds and content types are rejected by the guards", () => {
  assert.equal(isAssetKind("businessLogo"), true);
  assert.equal(isAssetKind("toString"), false);
  assert.equal(isAssetContentType("image/gif"), false);
  assert.equal(isAssetContentType("image/jpeg"), true);
});
