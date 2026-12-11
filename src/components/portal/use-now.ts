"use client";

import { useSyncExternalStore } from "react";

/**
 * One shared clock for every "open now" badge on the page: a single interval
 * no matter how many cards subscribe, stopped when the last one unmounts.
 */
const TICK_MS = 30_000;
const listeners = new Set<() => void>();
let current: Date | null = null;
let timer: number | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === null) {
    current = new Date();
    timer = window.setInterval(() => {
      current = new Date();
      listeners.forEach((notify) => notify());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => current;
const getServerSnapshot = () => null;

/**
 * The current time, refreshed every 30 seconds.
 *
 * `null` on the server and during hydration: "open now" depends on the
 * visitor's clock, so the server render stays neutral and nothing mismatches.
 */
export function useNow(): Date | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
