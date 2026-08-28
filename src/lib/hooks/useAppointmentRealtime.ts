"use client";

import { useEffect, useRef, useState } from "react";
import { createClient, type RealtimeChannel } from "@supabase/supabase-js";
import { env } from "~/env";
import { APPOINTMENT_REALTIME_EVENT } from "~/lib/realtime/constants";

export type AppointmentRealtimeStatus =
  | "disabled"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

interface UseAppointmentRealtimeOptions {
  topics: readonly string[];
  onInvalidate: () => void | Promise<void>;
}

let browserClient: ReturnType<typeof createClient> | null = null;

function getBrowserClient() {
  if (browserClient) return browserClient;
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null;
  }
  browserClient = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  return browserClient;
}

export function useAppointmentRealtime({
  topics,
  onInvalidate,
}: UseAppointmentRealtimeOptions) {
  const [status, setStatus] = useState<AppointmentRealtimeStatus>("connecting");
  const invalidateRef = useRef(onInvalidate);
  const topicsKey = [...new Set(topics)].sort().join("|");
  invalidateRef.current = onInvalidate;

  useEffect(() => {
    const supabase = getBrowserClient();
    const activeTopics = topicsKey ? topicsKey.split("|") : [];
    if (!supabase || activeTopics.length === 0) {
      setStatus("disabled");
      return;
    }

    let active = true;
    let debounceTimer: number | null = null;
    const subscribedTopics = new Set<string>();
    const channels: RealtimeChannel[] = [];
    const invalidate = () => {
      if (!active) return;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void invalidateRef.current();
      }, 80);
    };

    setStatus("connecting");
    for (const topic of activeTopics) {
      const channel = supabase
        .channel(topic)
        .on("broadcast", { event: APPOINTMENT_REALTIME_EVENT }, invalidate)
        .subscribe((nextStatus) => {
          if (!active) return;
          if (nextStatus === "SUBSCRIBED") {
            subscribedTopics.add(topic);
            if (subscribedTopics.size >= activeTopics.length) {
              setStatus("connected");
              invalidate();
            }
          } else if (nextStatus === "CHANNEL_ERROR") {
            setStatus("error");
          } else if (nextStatus === "TIMED_OUT") {
            setStatus("reconnecting");
          } else if (nextStatus === "CLOSED") {
            setStatus("reconnecting");
          }
        });
      channels.push(channel);
    }

    const reconcile = () => {
      if (document.visibilityState === "visible") invalidate();
    };
    window.addEventListener("online", reconcile);
    document.addEventListener("visibilitychange", reconcile);

    return () => {
      active = false;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      window.removeEventListener("online", reconcile);
      document.removeEventListener("visibilitychange", reconcile);
      for (const channel of channels) void supabase.removeChannel(channel);
    };
  }, [topicsKey]);

  return status;
}
