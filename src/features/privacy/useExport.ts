import { useRef, useState } from "react";

import { shareExport, type ExportFormat } from "@/device/exportFile";
import { exportData } from "@/domain/privacy";
import { useCtx } from "@/features/profile/useCtx";
import { strings } from "@/strings/en";

import { toCsv } from "./csv";

const t = strings.exportData;

export type ExportKind = "json" | "csv";

/** The phone's local date, for the file name: reshit-2026-12-06.json */
function today(now: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const FORMATS: Record<ExportKind, (date: string) => ExportFormat> = {
  json: (date) => ({
    name: `reshit-${date}.json`,
    mimeType: "application/json",
    uti: "public.json",
  }),
  csv: (date) => ({
    name: `reshit-${date}.csv`,
    mimeType: "text/csv",
    uti: "public.comma-separated-values-text",
  }),
};

/**
 * Builds the copy and hands it to the share sheet. One export at a time: a
 * second tap while the sheet is open does nothing. Nothing is changed.
 */
export function useExport() {
  const ctx = useCtx();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  async function share(kind: ExportKind) {
    if (!ctx || running.current) return;
    running.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const now = ctx.now();
      const data = exportData(ctx);
      const contents =
        kind === "json" ? JSON.stringify(data, null, 2) : toCsv(data);
      const result = await shareExport(FORMATS[kind](today(now)), contents, t.dialogTitle);
      if (result === "unavailable") setNotice(t.unavailable);
      if (result === "downloaded") setNotice(t.downloaded);
    } catch (cause) {
      if (__DEV__) console.error("Export failed", cause);
      setNotice(t.failed);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return { share, busy, notice };
}
