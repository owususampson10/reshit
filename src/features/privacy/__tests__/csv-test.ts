import type { ExportData } from "../../../domain/privacy";
import { strings } from "../../../strings/en";
import { cell, toCsv } from "../csv";

const base: ExportData = {
  app: "Reshit",
  format: 1,
  exportedAt: "2026-12-06T15:00:00.000Z",
  tasks: [
    {
      id: "t1",
      title: "Tax return",
      category: "Admin",
      status: "current",
      createdAt: "2026-12-01T09:00:00.000Z",
      archivedAt: null,
    },
  ],
  attempts: [
    {
      id: "a1",
      taskId: "t1",
      barrier: "missing_resource",
      suggestion: null,
      state: "CLOSED",
      openedAt: "2026-12-01T09:00:00.000Z",
      startedAt: "2026-12-01T09:05:00.000Z",
      step: {
        action: "Open the form",
        startSignal: "It is open",
        cue: "After lunch",
        cueAtLocal: "2026-12-01T13:00",
        estimateMin: null,
      },
      outcome: {
        type: "started_only",
        note: 'Said "later", then did it',
        nextAction: null,
        promptedBy: "cue",
        recordedAt: "2026-12-01T09:30:00.000Z",
      },
    },
    {
      id: "a2",
      taskId: "t1",
      barrier: null,
      suggestion: null,
      state: "DRAFT",
      openedAt: "2026-12-02T09:00:00.000Z",
      startedAt: null,
      step: null,
      outcome: null,
    },
  ],
  settings: null,
  consent: [],
};

const lines = (csv: string) => csv.replace(/^﻿/, "").split("\r\n");

describe("toCsv", () => {
  test("one header, then one row per attempt, in plain words", () => {
    const rows = lines(toCsv(base));
    expect(rows).toHaveLength(3);
    expect(rows[0]).toBe(
      strings.exportData.columns.map((c) => `"${c}"`).join(","),
    );
    expect(rows[1]).toBe(
      [
        "Tax return",
        "Admin",
        "Current",
        "2026-12-01T09:00:00.000Z",
        strings.barrier.names.missing_resource,
        "Open the form",
        "It is open",
        "After lunch",
        "2026-12-01T13:00",
        "2026-12-01T09:05:00.000Z",
        strings.outcome.choices.started_only,
        'Said ""later"", then did it',
        "",
        "Cue",
        "2026-12-01T09:30:00.000Z",
      ]
        .map((c) => `"${c}"`)
        .join(","),
    );
    expect(rows[2]).toContain(`"${strings.exportData.skipped}"`);
  });

  test("starts with a byte-order mark, so spreadsheets read accents right", () => {
    expect(toCsv(base).startsWith("﻿")).toBe(true);
  });

  test("a task with no attempts still gets a row", () => {
    const rows = lines(toCsv({ ...base, attempts: [] }));
    expect(rows).toHaveLength(2);
    expect(rows[1].startsWith('"Tax return"')).toBe(true);
  });

  test("no tasks: the header only", () => {
    expect(lines(toCsv({ ...base, tasks: [], attempts: [] }))).toHaveLength(1);
  });
});

describe("cell", () => {
  test("quotes everything and doubles inner quotes", () => {
    expect(cell('a "b", c')).toBe('"a ""b"", c"');
    expect(cell("two\nlines")).toBe('"two\nlines"');
    expect(cell(null)).toBe('""');
  });

  test.each(["=1+1", "+SUM(A1)", "-2+3", "@cmd", "\tx", "\rx"])(
    "a cell starting %p can't run as a spreadsheet formula",
    (text) => {
      expect(cell(text)).toBe(`"'${text}"`);
    },
  );

  test("ordinary text is left as written", () => {
    expect(cell("Call mum - later")).toBe('"Call mum - later"');
  });
});
