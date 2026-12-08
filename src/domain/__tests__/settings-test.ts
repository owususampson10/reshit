import { outbox, supportPref } from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import { startAsGuest } from "../guest";
import { DEFAULT_QUIET_HOURS, setQuietHours } from "../settings";
import { quietHours, type Ctx } from "../usecases";

// RS12: quiet hours, kept on the phone and queued for sync like any change.

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;

beforeEach(async () => {
  const created = await createTestDb();
  sqlite = created.sqlite;
  let n = 0;
  const base = { db: created.db, now: () => new Date(2026, 11, 5, 9), newId: () => `id-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
});
afterEach(() => sqlite.close());

const queued = () => ctx.db.select().from(outbox).all();
/** The copy of the profile waiting to sync. */
const queuedProfile = () =>
  queued().find((r) => r.entity === "support_pref")?.payload as { quietHours: unknown };

describe("setQuietHours", () => {
  test("starts off, and the usual times are 22:00 to 07:00", () => {
    expect(quietHours(ctx)).toBeNull();
    expect(DEFAULT_QUIET_HOURS).toEqual({ start: "22:00", end: "07:00" });
  });

  test("keeps the times, and queues the change", () => {
    expect(setQuietHours(ctx, { start: "21:30", end: "06:45" })).toEqual({
      ok: true,
      value: { start: "21:30", end: "06:45" },
    });
    expect(quietHours(ctx)).toEqual({ start: "21:30", end: "06:45" });
    expect(queuedProfile().quietHours).toEqual({ start: "21:30", end: "06:45" });
  });

  test("off clears them", () => {
    setQuietHours(ctx, DEFAULT_QUIET_HOURS);
    expect(setQuietHours(ctx, null)).toEqual({ ok: true, value: null });
    expect(quietHours(ctx)).toBeNull();
  });

  test("saving the same times again changes nothing", () => {
    setQuietHours(ctx, DEFAULT_QUIET_HOURS);
    const before = queued();
    setQuietHours(ctx, { ...DEFAULT_QUIET_HOURS });
    setQuietHours(ctx, DEFAULT_QUIET_HOURS);
    expect(queued()).toEqual(before);
  });

  test.each([
    ["25:00", "07:00"],
    ["22:00", "7:00"],
    ["22:60", "07:00"],
    ["", "07:00"],
    ["ten", "07:00"],
  ])("refuses a time that isn't one (%p to %p)", (start, end) => {
    expect(setQuietHours(ctx, { start, end })).toEqual({ ok: false, error: "invalid" });
    expect(quietHours(ctx)).toBeNull();
  });

  test("refuses the same start and end: that would be no quiet hours at all", () => {
    expect(setQuietHours(ctx, { start: "22:00", end: "22:00" })).toEqual({
      ok: false,
      error: "same_times",
    });
  });

  test("only changes the user's own settings", () => {
    const other = { ...ctx, ownerId: "someone-else" };
    expect(setQuietHours(other, DEFAULT_QUIET_HOURS)).toEqual({ ok: false, error: "not_found" });
    expect(ctx.db.select().from(supportPref).get()!.quietHours).toBeNull();
  });
});
