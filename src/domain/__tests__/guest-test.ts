import { outbox, supportPref } from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import { findGuest, startAsGuest } from "../guest";

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Parameters<typeof startAsGuest>[0];

beforeEach(async () => {
  const created = await createTestDb();
  sqlite = created.sqlite;
  let n = 0;
  ctx = {
    db: created.db,
    now: () => new Date("2026-12-01T10:00:00Z"),
    newId: () => `id-${++n}`,
  };
});
afterEach(() => sqlite.close());

test("there is no guest at first", () => {
  expect(findGuest(ctx.db)).toBeNull();
});

test("starting creates a guest with the gentle defaults, and queues it", () => {
  const ownerId = startAsGuest(ctx);
  expect(findGuest(ctx.db)).toBe(ownerId);
  expect(ctx.db.select().from(supportPref).all()).toMatchObject([
    { ownerId, level: "guided", reminders: false, probeOptIn: false },
  ]);
  expect(ctx.db.select().from(outbox).all()).toMatchObject([
    { entity: "support_pref", baseRevision: 0 },
  ]);
});

test("starting twice keeps the same guest", () => {
  const first = startAsGuest(ctx);
  expect(startAsGuest(ctx)).toBe(first);
  expect(ctx.db.select().from(supportPref).all()).toHaveLength(1);
  expect(ctx.db.select().from(outbox).all()).toHaveLength(1);
});

test("a deleted guest doesn't count", () => {
  startAsGuest(ctx);
  sqlite.exec("UPDATE support_pref SET deleted_at = '2026-12-01'");
  expect(findGuest(ctx.db)).toBeNull();
});

test("if queuing fails, no guest is saved", () => {
  sqlite.exec(
    "CREATE TRIGGER refuse BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT, 'no room'); END",
  );
  expect(() => startAsGuest(ctx)).toThrow(/no room/);
  expect(findGuest(ctx.db)).toBeNull();
});
