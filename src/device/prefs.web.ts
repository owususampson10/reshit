// The browser build: SQLite opens asynchronously there, so a synchronous
// first read uses the browser's own storage instead. Same rules as prefs.ts.
import type { PrefKey } from "./prefs";

export type { PrefKey };

const KEY = (key: PrefKey) => `reshit.${key}`;

export function readPref(key: PrefKey): string | null {
  try {
    return globalThis.localStorage?.getItem(KEY(key)) ?? null;
  } catch {
    return null;
  }
}

export function writePref(key: PrefKey, value: string | null): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(KEY(key));
    else globalThis.localStorage?.setItem(KEY(key), value);
  } catch {
    // Private browsing can refuse storage; the choice lasts until reload.
  }
}

export function clearPrefs(): void {
  writePref("theme", null);
  writePref("textScale", null);
}
