# Storage

Images live in the Supabase `public-assets` bucket. Nothing in the app builds a
storage path by hand — a caller names an asset _kind_ and the id it belongs to,
and `assets.ts` decides the rest.

```
public-assets/
└── businesses/{businessId}/
    ├── logo.{webp|png|jpg}
    └── employees/{workerId}/avatar.{webp|png|jpg}
```

## Using it

```tsx
const logo = useAssetUpload("businessLogo");
const url = await logo.upload(file); // saved to BusinessSettings.brandLogoUrl

const avatar = useAssetUpload("workerAvatar", worker.id);
await avatar.upload(file); // saved to User.image
await avatar.remove();
```

`upload` returns the public URL and has already written it to the record, or
returns `null` after toasting a Croatian error. `isUploading`, `accept` and
`maxBytes` are there for the field UI.

Server code that needs the same thing (seeds, cascade cleanup) calls
`createAssetUploadUrl` / `finalizeAssetUpload` / `removeAsset` in `service.ts`.

## How a write is authorised

`storage.objects` has **no RLS policies**, so the publishable key in the browser
can write nothing at all. Every write goes through `SUPABASE_SECRET_KEY` (`sb_secret_…`)
on the server:

1. `POST /api/admin/storage/assets` — checks `ASSET_PERMISSIONS[kind]`, confirms
   the target row belongs to the _session's_ business, derives the path from
   that business id, and returns a signed upload URL.
2. The browser uploads straight to Supabase. Bytes never touch the app, so the
   platform request-body limit does not apply.
3. `PUT …/assets` — re-checks permission, accepts the path only if it is one
   this business could have been handed, deletes the same asset under other
   extensions, and saves the URL.

Because the client only ever sends `{ kind, targetId }`, a valid session cannot
write into another tenant's folder.

## Cache busting

Paths are stable (`logo.webp` stays `logo.webp`), which is what keeps the bucket
readable. The public URL therefore carries a `?v=<epoch>` stamp written at
finalize time; objects themselves are stored `immutable` with a one-year TTL.

## Adding a kind

Add an entry to `ASSET_DEFINITIONS` in `assets.ts`, a permission in
`ASSET_PERMISSIONS`, and a `resolveTarget` / `persistAssetUrl` case in
`service.ts`. A location cover would be four lines plus the column to store it.
