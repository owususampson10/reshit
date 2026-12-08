import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/**
 * Export files live in one folder of the phone's cache, so every leftover
 * can be removed in one go: before each export, after it, and on Delete.
 */
const folder = () => new Directory(Paths.cache, "export");

/** Removes every export file. Never throws: the phone also clears its cache. */
export function clearExports(): void {
  try {
    const dir = folder();
    if (dir.exists) dir.delete();
  } catch (cause) {
    if (__DEV__) console.error("Couldn't remove old export files", cause);
  }
}

export type ExportFormat = { name: string; mimeType: string; uti: string };
/** "downloaded" comes only from the browser build. */
export type ExportResult = "shared" | "unavailable" | "downloaded";

/**
 * Writes the text to a file and opens the share sheet with it. "unavailable"
 * if this phone can't share; throws if the file couldn't be written. The
 * file is removed once the share sheet closes, or if anything fails.
 */
export async function shareExport(
  format: ExportFormat,
  contents: string,
  dialogTitle: string,
): Promise<ExportResult> {
  if (!(await Sharing.isAvailableAsync())) return "unavailable";
  clearExports();
  try {
    const dir = folder();
    dir.create({ intermediates: true, idempotent: true });
    const file = new File(dir, format.name);
    file.create({ overwrite: true });
    await file.write(contents);
    await Sharing.shareAsync(file.uri, {
      mimeType: format.mimeType,
      UTI: format.uti,
      dialogTitle,
    });
  } finally {
    clearExports();
  }
  return "shared";
}
