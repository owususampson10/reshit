// The browser build, used for testing: no share sheet for local files there
// (expo-sharing says so), so the file is downloaded instead.
import type { ExportFormat, ExportResult } from "./exportFile";

export type { ExportFormat, ExportResult };

export function clearExports(): void {
  // Nothing is kept: the download link is released straight away.
}

export async function shareExport(
  format: ExportFormat,
  contents: string,
): Promise<ExportResult> {
  const url = URL.createObjectURL(new Blob([contents], { type: format.mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = format.name;
  link.click();
  // Released a moment later: some browsers cancel a download released at once.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
