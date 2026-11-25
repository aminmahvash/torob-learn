
"use client";

import { useSyncExternalStore } from "react";

const fallback = new Map<string, string>();
const signal = "torob-preference-change";

function read(key: string, area: "localStorage" | "sessionStorage") {
  if (fallback.has(key)) return fallback.get(key) ?? "";
  try {
    return window[area].getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function setPreference(key: string, area: "localStorage" | "sessionStorage", value: string) {
  try {
    if (value) window[area].setItem(key, value);
    else window[area].removeItem(key);
    fallback.delete(key);
  } catch {
    fallback.set(key, value);
  }
  window.dispatchEvent(new Event(signal));
}

function subscribe(callback: () => void) {
  window.addEventListener(signal, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(signal, callback);
    window.removeEventListener("storage", callback);
  };
}

export function usePreference(key: string, area: "localStorage" | "sessionStorage") {
  return useSyncExternalStore(subscribe, () => read(key, area), () => "");
}

export function readList(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}
