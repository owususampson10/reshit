import { sql } from "drizzle-orm";

import * as schema from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import { saveDutyDraft } from "../drafts";
import { startAsGuest } from "../guest";
import { consentGiven, deleteAllData, exportData } from "../privacy";
import {
  captureDuty,
  chooseBarrier,
  chooseCue,
  confirmStart,
  keepReminder,
  recordOutcome,
  savePlan,
  startNow,
  type Ctx,
} from "../usecases";

let created: Awaited<ReturnType<typeof createTestDb>>;
let ctx: Ctx;
const NOW = new Date("2026-12-06T15:00:00.000Z");

beforeEach(async () => {
  created = await createTestDb();
  let n = 0;
  const base = { db: created.db, now: () => NOW, newId: () => `id-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
});
afterEach(() => created.sqlite.close());

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}

/** One finished attempt with a cue, and one still waiting with a reminder. */
function fill(c: Ctx = ctx) {
  const duty = must(captureDuty(c, { title: "Tax return", category: "Admin" }));
  const first = must(chooseBarrier(c, { dutyId: duty.id, barrier: "fear" }));
  must(savePlan(c, { episodeId: first.id, action: "Open the form", startSignal: "It is open" }));
  must(startNow(c, { episodeId: first.id }));
  must(confirmStart(c, { episodeId: first.id }));
  must(
    recordOutcome(c, {
      episodeId: first.id,
      type: "finished",
      note: "Easier than I thought",
      nextAction: "Find the receipts",
    }),
  );
  const second = must(chooseBarrier(c, { dutyId: duty.id, barrier: null }));
  must(
    chooseCue(c, {
      episodeId: second.id,
      action: "Find the receipts",
      startSignal: "The box is out",
      cueText: "After lunch",
      date: "2026-12-07",
      time: "13:00",
    }),
  );
  must(keepReminder(c, { episodeId: second.id, notificationId: "n1", fireAt: new Date("2026-12-07T13:00:00.000Z") }));
  saveDutyDraft(c.db, c.ownerId, c.now, { title: "Half typed", category: null });
  return { duty, first, second };
}

const count = (table: string) =>
  (created.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

const TABLES = [
  "responsibility",
  "rescue_episode",
  "action_plan",
  "outcome",
  "support_pref",
  "consent",
  "outbox",
  "draft",
  "reminder",
];

describe("export", () => {
  test("has every task, attempt, step, cue and outcome, readable and linked", () => {
    const { duty, first, second } = fill();
    const data = exportData(ctx);
    expect(data).toMatchObject({ app: "Reshit", format: 1, exportedAt: NOW.toISOString() });
    expect(data.tasks).toEqual([
      {
        id: duty.id,
        title: "Tax return",
        category: "Admin",
        status: "current",
        createdAt: NOW.toISOString(),
        archivedAt: null,
      },
    ]);
    expect(data.attempts).toEqual([
      {
        id: first.id,
        taskId: duty.id,
        barrier: "fear",
        suggestion: expect.any(String),
        state: "CLOSED",
        openedAt: NOW.toISOString(),
        startedAt: NOW.toISOString(),
        step: {
          action: "Open the form",
          startSignal: "It is open",
          cue: null,
          cueAtLocal: null,
          estimateMin: null,
        },
        outcome: {
          type: "finished",
          note: "Easier than I thought",
          nextAction: "Find the receipts",
          promptedBy: "none",
          recordedAt: NOW.toISOString(),
        },
      },
      expect.objectContaining({
        id: second.id,
        barrier: null,
        state: "READY",
        startedAt: null,
        step: expect.objectContaining({ cue: "After lunch", cueAtLocal: "2026-12-07T13:00" }),
        outcome: null,
      }),
    ]);
    expect(data.settings).toEqual({
      supportLevel: "guided",
      supportOrigin: "default",
      levelSetAt: null,
      quietHours: null,
      reminders: false,
      returnMessage: false,
    });
    expect(data.consent).toEqual([]);
  });

  test("leaves out the outbox, phone reminder ids and half-typed drafts", () => {
    fill();
    const text = JSON.stringify(exportData(ctx));
    expect(text).not.toContain("Half typed");
    expect(text).not.toContain("n1");
    expect(text).not.toContain("mutationId");
  });

  test("has only this guest's rows, never another owner's (such as old probe rows)", () => {
    fill();
    const probe: Ctx = { ...ctx, ownerId: "probe-1", newId: (() => { let n = 0; return () => `probe-id-${++n}`; })() };
    must(captureDuty(probe, { title: "Probe secret" }));
    const text = JSON.stringify(exportData(ctx));
    expect(text).not.toContain("Probe secret");
    expect(text).not.toContain("probe-");
  });

  test("an empty profile exports empty lists, not an error", () => {
    expect(exportData(ctx)).toMatchObject({ tasks: [], attempts: [] });
  });
});

describe("delete all data", () => {
  test("empties every table, for every owner, in one go", () => {
    fill();
    must(captureDuty({ ...ctx, ownerId: "probe-1", newId: () => "probe-x" }, { title: "Probe" }));
    for (const table of ["responsibility", "outbox", "draft", "reminder", "support_pref"])
      expect(count(table)).toBeGreaterThan(0);
    deleteAllData(ctx.db);
    for (const table of TABLES) expect([table, count(table)]).toEqual([table, 0]);
  });

  test("keeps the database's own version record, so it opens normally next time", () => {
    deleteAllData(ctx.db);
    expect(count("__drizzle_migrations")).toBeGreaterThan(0);
  });

  test("is all or nothing: if one table can't be emptied, nothing is lost", () => {
    fill();
    const before = TABLES.map(count);
    created.sqlite.exec(
      "CREATE TRIGGER refuse BEFORE DELETE ON support_pref BEGIN SELECT RAISE(ABORT, 'locked'); END",
    );
    expect(() => deleteAllData(ctx.db)).toThrow(/locked/);
    expect(TABLES.map(count)).toEqual(before);
  });

  test("a new guest can start afterwards", () => {
    fill();
    deleteAllData(ctx.db);
    const again = startAsGuest({ db: ctx.db, now: () => NOW, newId: () => "fresh" });
    expect(again).toBe("fresh");
    expect(exportData({ ...ctx, ownerId: again }).tasks).toEqual([]);
  });

  test("leaves no deleted text in the file's free space", () => {
    fill();
    // Enough text to fill many pages, which deleting would leave free.
    for (let i = 0; i < 200; i++)
      saveDutyDraft(ctx.db, `owner-${i}`, ctx.now, { title: "x".repeat(1000), category: null });
    deleteAllData(ctx.db);
    expect(created.sqlite.prepare("PRAGMA freelist_count").get()).toEqual({ freelist_count: 0 });
  });
});

describe("consent", () => {
  test("is off by default: a new guest has given none", () => {
    expect(count("consent")).toBe(0);
    expect(consentGiven(ctx, "analytics")).toBe(false);
    expect(consentGiven(ctx, "sync")).toBe(false);
  });

  test("counts only a grant that wasn't withdrawn, for this owner", () => {
    const row = (id: string, ownerId: string, withdrawnAt: string | null) => ({
      id,
      ownerId,
      createdAt: "x",
      updatedAt: "x",
      scope: "sync" as const,
      version: 1,
      grantedAt: "2026-12-01T00:00:00.000Z",
      withdrawnAt,
    });
    ctx.db.insert(schema.consent).values(row("c1", "someone-else", null)).run();
    expect(consentGiven(ctx, "sync")).toBe(false);
    ctx.db.insert(schema.consent).values(row("c2", ctx.ownerId, "2026-12-02T00:00:00.000Z")).run();
    expect(consentGiven(ctx, "sync")).toBe(false);
    ctx.db.insert(schema.consent).values(row("c3", ctx.ownerId, null)).run();
    expect(consentGiven(ctx, "sync")).toBe(true);
    expect(consentGiven(ctx, "analytics")).toBe(false);
  });
});

describe("outbox keeps only the newest unsent copy of a record", () => {
  const rows = () => ctx.db.select().from(schema.outbox).all();

  test("an edited record leaves one row, with the newest text", () => {
    const duty = must(captureDuty(ctx, { title: "Report" }));
    const episode = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: null }));
    must(savePlan(ctx, { episodeId: episode.id, action: "Old private words", startSignal: "Open" }));
    must(savePlan(ctx, { episodeId: episode.id, action: "New words", startSignal: "Open" }));
    expect(JSON.stringify(rows())).toContain("New words");
    expect(JSON.stringify(rows())).not.toContain("Old private words");
    const recordIds = rows().map((r) => r.recordId);
    expect(new Set(recordIds).size).toBe(recordIds.length);
  });

  test("keeps the revision the cloud last saw, so a later sync can spot clashes", () => {
    const { first } = fill();
    const episodeRows = rows().filter((r) => r.recordId === first.id);
    expect(episodeRows).toHaveLength(1);
    expect(episodeRows[0].baseRevision).toBe(0);
    expect(episodeRows[0].payload).toMatchObject({ state: "CLOSED" });
  });

  test("a copy already sent is kept; the next change starts a new row from there", () => {
    const duty = must(captureDuty(ctx, { title: "First" }));
    ctx.db.run(sql`UPDATE outbox SET sent_at = '2026-12-06T15:00:00.000Z'`);
    const episode = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: null }));
    must(savePlan(ctx, { episodeId: episode.id, action: "A", startSignal: "B" }));
    must(startNow(ctx, { episodeId: episode.id }));
    const dutyRows = rows().filter((r) => r.recordId === duty.id);
    expect(dutyRows).toHaveLength(1);
    expect(dutyRows[0].sentAt).not.toBeNull();
    const episodeRows = rows().filter((r) => r.recordId === episode.id);
    expect(episodeRows.map((r) => [r.baseRevision, r.sentAt])).toEqual([[0, null]]);
  });
});
