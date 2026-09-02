"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "~/env";

let browserClient: SupabaseClient | null = null;

/**
 * One publishable-key client per tab, shared by Realtime and Storage uploads so
 * the app never opens a second websocket. `null` when Supabase is unconfigured.
 */
export function supabaseBrowserClient() {
  if (browserClient) return browserClient;
  if (
    !env.NEXT_PUBLIC_SUPABASE_URL ||
    !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return null;
  }
  browserClient = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
  return browserClient;
}
