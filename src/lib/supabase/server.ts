import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "~/env";

let secretClient: SupabaseClient | null = null;

/**
 * The secret-key client bypasses RLS, so it exists only on the server and only
 * for Storage. `storage.objects` carries no policies at all, which means the
 * publishable key can write nothing — every write in the app goes through here
 * or through an upload URL this client signed.
 *
 * Returns `null` when Storage is not configured, so a deployment without the
 * key degrades to "uploads unavailable" rather than crashing at import time.
 */
export function supabaseSecretClient() {
  if (secretClient) return secretClient;

  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;

  secretClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return secretClient;
}

export function supabaseStorageUrl() {
  return env.NEXT_PUBLIC_SUPABASE_URL ?? null;
}
