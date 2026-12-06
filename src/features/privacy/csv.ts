import type { ExportData } from "@/domain/privacy";
import { strings } from "@/strings/en";

const t = strings.exportData;

/** Cells a spreadsheet would treat as a formula start with one of these. */
const FORMULA = /^[=+\-@\t\r]/;

/**
 * One CSV cell. Every cell is quoted, so commas and line breaks stay inside
 * it. Text that a spreadsheet would run as a formula gets a leading ' so it
 * opens as plain words.
 */
export function cell(value: string | null): string {
  const text = value ?? "";
  const safe = FORMULA.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * The export as a spreadsheet: one row per attempt, with its task's details
 * repeated, and one row for a task with no attempts. In plain words, not ids.
 * Starts with a byte-order mark so spreadsheets read accented letters right.
 */
export function toCsv(data: ExportData): string {
  const byTask = new Map<string, ExportData["attempts"]>();
  for (const a of data.attempts) {
    const list = byTask.get(a.taskId);
    if (list) list.push(a);
    else byTask.set(a.taskId, [a]);
  }
  const rows = data.tasks.flatMap((task) => {
    const taskCells = [task.title, task.category, t.status[task.status]];
    const attempts = byTask.get(task.id) ?? [];
    if (attempts.length === 0)
      return [[...taskCells, ...Array<null>(t.columns.length - 3).fill(null)]];
    return attempts.map((a) => [
      ...taskCells,
      a.openedAt,
      a.barrier ? strings.barrier.names[a.barrier] : t.skipped,
      a.step?.action ?? null,
      a.step?.startSignal ?? null,
      a.step?.cue ?? null,
      a.step?.cueAtLocal ?? null,
      a.startedAt,
      a.outcome ? strings.outcome.choices[a.outcome.type] : null,
      a.outcome?.note ?? null,
      a.outcome?.nextAction ?? null,
      a.outcome ? t.promptedBy[a.outcome.promptedBy] : null,
      a.outcome?.recordedAt ?? null,
    ]);
  });
  return (
    "﻿" +
    [t.columns, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")
  );
}
