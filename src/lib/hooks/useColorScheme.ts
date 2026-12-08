"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  COLOR_SCHEME_STORAGE_KEY,
  ColorScheme,
  DEFAULT_COLOR_SCHEME,
  isColorScheme,
} from "@/lib/colorScheme";

const listeners = new Set<() => void>();

const read = (): ColorScheme => {
  try {
    const v = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    return isColorScheme(v) ? v : DEFAULT_COLOR_SCHEME;
  } catch {
    return DEFAULT_COLOR_SCHEME;
  }
};

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  // Keep other tabs in sync
  const onStorage = (e: StorageEvent) => {
    if (e.key !== COLOR_SCHEME_STORAGE_KEY) return;
    document.documentElement.setAttribute("data-accent", read());
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
};

export function useColorScheme() {
  const colorScheme = useSyncExternalStore(
    subscribe,
    read,
    () => DEFAULT_COLOR_SCHEME,
  );

  const setColorScheme = useCallback((next: ColorScheme) => {
    try {
      localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, next);
    } catch {}
    document.documentElement.setAttribute("data-accent", next);
    listeners.forEach((l) => l());
  }, []);

  return { colorScheme, setColorScheme };
}
