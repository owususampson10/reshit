import { draft } from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import {
  clearDutyDraft,
  clearNeedDraft,
  clearPlanDraft,
  DRAFT_MAX,
  loadDutyDraft,
  loadNeedDraft,
  loadPlanDraft,
  saveDutyDraft,
  saveNeedDraft,
  savePlanDraft,
} from "../drafts";

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let db: Awaited<ReturnType<typeof createTestDb>>["db"];
const now = () => new Date("2026-12-02T10:00:00Z");

beforeEach(async () => {
  ({ db, sqlite } = await createTestDb());
});
afterEach(() => sqlite.close());

test("nothing is saved at first", () => {
  expect(loadDutyDraft(db, "me")).toBeNull();
});

test("saves exactly what was typed, spaces and all, and replaces it", () => {
  saveDutyDraft(db, "me", now, { title: " Repo", category: null });
  saveDutyDraft(db, "me", now, { title: " Report ", category: "Work" });
  expect(loadDutyDraft(db, "me")).toEqual({
    title: " Report ",
    category: "Work",
  });
  expect(db.select().from(draft).all()).toHaveLength(1);
});

test("a huge paste is cut short, so it can't fill the phone", () => {
  saveDutyDraft(db, "me", now, {
    title: "a".repeat(DRAFT_MAX * 10),
    category: null,
  });
  expect(loadDutyDraft(db, "me")?.title).toHaveLength(DRAFT_MAX);
  // Cut before it's written, not only when read back.
  const stored = db.select().from(draft).get()?.payload as { title: string };
  expect(stored.title).toHaveLength(DRAFT_MAX);
});

test("an empty form leaves nothing behind", () => {
  saveDutyDraft(db, "me", now, { title: "Report", category: null });
  saveDutyDraft(db, "me", now, { title: "", category: null });
  expect(loadDutyDraft(db, "me")).toBeNull();
  expect(db.select().from(draft).all()).toEqual([]);
});

test("clearing removes it", () => {
  saveDutyDraft(db, "me", now, { title: "Report", category: null });
  clearDutyDraft(db, "me");
  expect(loadDutyDraft(db, "me")).toBeNull();
});

test("each person only sees their own draft", () => {
  saveDutyDraft(db, "me", now, { title: "Mine", category: null });
  expect(loadDutyDraft(db, "someone else")).toBeNull();
  clearDutyDraft(db, "someone else");
  expect(loadDutyDraft(db, "me")?.title).toBe("Mine");
});

test.each([
  ["not JSON", "{oops"],
  ["the wrong shape", JSON.stringify({ title: 3 })],
  ["an unknown category", JSON.stringify({ title: "x", category: 5 })],
])("a damaged draft (%s) is ignored, not shown", (_name, payload) => {
  sqlite
    .prepare(
      "INSERT INTO draft (owner_id, key, payload, updated_at) VALUES ('me', 'duty', ?, 'x')",
    )
    .run(payload);
  expect(loadDutyDraft(db, "me")).toBeNull();
});

test("drafts never go to the sync queue", () => {
  saveDutyDraft(db, "me", now, { title: "Report", category: null });
  expect(sqlite.prepare("SELECT count(*) AS n FROM outbox").get()).toEqual({
    n: 0,
  });
});

describe("drafts tied to one attempt", () => {
  test("the plan comes back for the same attempt, as typed", () => {
    savePlanDraft(db, "me", now, {
      episodeId: "ep-1",
      action: " Open the report",
      startSignal: "",
    });
    expect(loadPlanDraft(db, "me", "ep-1")).toEqual({
      action: " Open the report",
      startSignal: "",
    });
  });

  test("a draft from another attempt is ignored", () => {
    savePlanDraft(db, "me", now, { episodeId: "old", action: "x", startSignal: "y" });
    expect(loadPlanDraft(db, "me", "new")).toBeNull();
  });

  test("the plan and the need are kept apart, and cleared apart", () => {
    savePlanDraft(db, "me", now, { episodeId: "ep-1", action: "a", startSignal: "b" });
    saveNeedDraft(db, "me", now, { episodeId: "ep-1", need: "A file" });
    saveDutyDraft(db, "me", now, { title: "Report", category: null });
    clearPlanDraft(db, "me");
    expect(loadPlanDraft(db, "me", "ep-1")).toBeNull();
    expect(loadNeedDraft(db, "me", "ep-1")).toBe("A file");
    expect(loadDutyDraft(db, "me")?.title).toBe("Report");
    clearNeedDraft(db, "me");
    expect(loadNeedDraft(db, "me", "ep-1")).toBeNull();
  });

  test("empty fields leave nothing behind", () => {
    savePlanDraft(db, "me", now, { episodeId: "ep-1", action: "a", startSignal: "" });
    savePlanDraft(db, "me", now, { episodeId: "ep-1", action: "", startSignal: "" });
    saveNeedDraft(db, "me", now, { episodeId: "ep-1", need: "" });
    expect(db.select().from(draft).all()).toEqual([]);
  });

  test("a huge paste is cut short before it is written", () => {
    savePlanDraft(db, "me", now, {
      episodeId: "ep-1",
      action: "a".repeat(DRAFT_MAX * 3),
      startSignal: "b".repeat(DRAFT_MAX * 3),
    });
    saveNeedDraft(db, "me", now, { episodeId: "ep-1", need: "c".repeat(DRAFT_MAX * 3) });
    for (const row of db.select().from(draft).all()) {
      for (const value of Object.values(row.payload as Record<string, string>)) {
        if (value !== "ep-1") expect(value).toHaveLength(DRAFT_MAX);
      }
    }
  });

  test.each([
    ["not JSON", "{oops"],
    ["no attempt", JSON.stringify({ action: "a", startSignal: "b" })],
    ["the wrong shape", JSON.stringify({ episodeId: "ep-1", action: 3, startSignal: "b" })],
  ])("a damaged plan draft (%s) is ignored", (_name, payload) => {
    sqlite
      .prepare(
        "INSERT INTO draft (owner_id, key, payload, updated_at) VALUES ('me', 'plan', ?, 'x')",
      )
      .run(payload);
    expect(loadPlanDraft(db, "me", "ep-1")).toBeNull();
  });

  test("each person only sees their own", () => {
    saveNeedDraft(db, "me", now, { episodeId: "ep-1", need: "Mine" });
    expect(loadNeedDraft(db, "someone else", "ep-1")).toBeNull();
  });
});
