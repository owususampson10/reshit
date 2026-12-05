import Storage from "expo-sqlite/kv-store";

/**
 * How the app looks on this phone: theme and text size. Kept outside the
 * main database because the first frame needs them before it opens, and
 * they are never synced. Reads and writes never throw: a broken store means
 * the defaults, and a choice that only lasts until the app closes.
 */
export type PrefKey = "theme" | "textScale";

export function readPref(key: PrefKey): string | null {
  try {
    return Storage.getItemSync(key);
  } catch (cause) {
    if (__DEV__) console.error(`Couldn't read ${key}`, cause);
    return null;
  }
}

export function writePref(key: PrefKey, value: string | null): void {
  try {
    if (value === null) Storage.removeItemSync(key);
    else Storage.setItemSync(key, value);
  } catch (cause) {
    if (__DEV__) console.error(`Couldn't save ${key}`, cause);
  }
}

/** Task 25's Delete all data clears these too. */
export function clearPrefs(): void {
  try {
    Storage.clearSync();
  } catch (cause) {
    if (__DEV__) console.error("Couldn't clear the display settings", cause);
  }
}
