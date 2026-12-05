import { eq } from "drizzle-orm";

import { rescueEpisode } from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import { weekSummary } from "../reflection";
import {
  captureDuty,
  chooseBarrier,
  chooseCue,
  confirmStart,
  keepReminder,
  recordOutcome,
  reminderTapped,
  savePlan,
  startNow,
  type Ctx,
} from "../usecases";

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;
let clock: Date;
// Sunday 6 December 2026, 15:00 local: the window is Mon 30 Nov to Sun 6 Dec.
const NOW = new Date(2026, 11, 6, 15, 0);

beforeEach(async () => {
  const created = await createTestDb();
  sqlite = created.sqlite;
  clock = NOW;
  let n = 0;
  ctx = { db: created.db, ownerId: "guest", now: () => clock, newId: () => `id-${++n}` };
});
afterEach(() => sqlite.close());

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}
const STEP = { action: "Open the report", startSignal: "It is open" };

/** A new attempt on the current duty (made on first use), active at `at`. */
function attempt(at: Date) {
  clock = at;
  const duty =
    ctx.db.select().from(rescueEpisode).all().length === 0
      ? must(captureDuty(ctx, { title: "Report" }))
      : undefined;
  const dutyId = duty?.id ?? ctx.db.select().from(rescueEpisode).get()!.responsibilityId;
  const e = must(chooseBarrier(ctx, { dutyId, barrier: null }));
  must(savePlan(ctx, { episodeId: e.id, ...STEP }));
  must(startNow(ctx, { episodeId: e.id }));
  return e.id;
}
function started(at: Date) {
  const id = attempt(at);
  must(confirmStart(ctx, { episodeId: id }));
  return id;
}
function close(id: string, type: "finished" | "started_only" | "rested" | "blocked" | "deferred", at = clock) {
  clock = at;
  must(recordOutcome(ctx, { episodeId: id, type, confirmStart: type === "finished" }));
}
const week = () => {
  clock = NOW;
  return weekSummary(ctx);
};
const day = (d: number, h = 10, m = 0) => new Date(2026, 11, d, h, m);

test("an empty week: seven zero days, today last, and no totals", () => {
  expect(week()).toEqual({
    days: [
      { day: "2026-11-30", starts: 0 },
      { day: "2026-12-01", starts: 0 },
      { day: "2026-12-02", starts: 0 },
      { day: "2026-12-03", starts: 0 },
      { day: "2026-12-04", starts: 0 },
      { day: "2026-12-05", starts: 0 },
      { day: "2026-12-06", starts: 0 },
    ],
    starts: 0,
    finished: 0,
    withoutReminder: 0,
    noOutcome: 0,
  });
});

test("confirmed starts are counted on the local day they happened", () => {
  close(started(day(2, 9)), "started_only");
  close(started(day(2, 23, 30)), "started_only");
  close(started(day(5, 12)), "finished");
  const w = week();
  expect(w.days.map((d) => d.starts)).toEqual([0, 0, 2, 0, 0, 1, 0]);
  expect(w.starts).toBe(3);
});

test("the window starts at local midnight six days ago", () => {
  close(started(new Date(2026, 10, 29, 23, 59)), "started_only");
  close(started(new Date(2026, 10, 30, 0, 0)), "started_only");
  expect(week().days[0]).toEqual({ day: "2026-11-30", starts: 1 });
  expect(week().starts).toBe(1);
});

test("a finish without a separate I've started is still one start, and one finish", () => {
  const id = attempt(day(4));
  close(id, "finished");
  expect(week()).toMatchObject({ starts: 1, finished: 1 });
});

test("a finish counts on the day it was recorded", () => {
  const id = started(new Date(2026, 10, 28, 10));
  close(id, "finished", day(1));
  expect(week()).toMatchObject({ starts: 0, finished: 1 });
});

test("rest, blocked or put off without a start count as nothing", () => {
  close(attempt(day(3)), "rested");
  close(attempt(day(3, 11)), "blocked");
  close(attempt(day(3, 12)), "deferred");
  expect(week()).toMatchObject({ starts: 0, finished: 0, withoutReminder: 0, noOutcome: 0 });
});

test("starts without a reminder leave out starts from a tapped reminder, but keep cue starts", () => {
  // From a tapped reminder.
  clock = day(3, 8);
  const duty = must(captureDuty(ctx, { title: "Report" }));
  const e = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: null }));
  must(chooseCue(ctx, { episodeId: e.id, ...STEP, cueText: "After coffee", date: "2026-12-03", time: "09:00", reminder: true }));
  must(keepReminder(ctx, { episodeId: e.id, notificationId: "n1", fireAt: day(3, 9) }));
  clock = day(3, 9);
  must(reminderTapped(ctx, { episodeId: e.id }));
  must(startNow(ctx, { episodeId: e.id }));
  must(confirmStart(ctx, { episodeId: e.id }));
  close(e.id, "finished");
  // From a cue with no reminder, then one with nothing.
  close(started(day(4)), "started_only");
  close(started(day(5)), "started_only");
  expect(week()).toMatchObject({ starts: 3, withoutReminder: 2 });
});

test("a start still open is counted, has no outcome yet, and checks its reminder", () => {
  started(day(6, 9));
  expect(week()).toMatchObject({ starts: 1, withoutReminder: 1, noOutcome: 1 });
});

test("a start still open that came from a tapped reminder isn't 'without a reminder'", () => {
  clock = day(6, 8);
  const duty = must(captureDuty(ctx, { title: "Report" }));
  const e = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: null }));
  must(chooseCue(ctx, { episodeId: e.id, ...STEP, cueText: "After coffee", date: "2026-12-06", time: "09:00", reminder: true }));
  must(keepReminder(ctx, { episodeId: e.id, notificationId: "n1", fireAt: day(6, 9) }));
  clock = day(6, 9);
  must(reminderTapped(ctx, { episodeId: e.id }));
  must(startNow(ctx, { episodeId: e.id }));
  must(confirmStart(ctx, { episodeId: e.id }));
  expect(week()).toMatchObject({ starts: 1, withoutReminder: 0, noOutcome: 1 });
});

test("another owner's and deleted attempts are left out", () => {
  const id = started(day(5));
  close(id, "finished");
  expect(weekSummary({ ...ctx, ownerId: "someone-else", now: () => NOW }).starts).toBe(0);
  ctx.db.update(rescueEpisode).set({ deletedAt: NOW.toISOString() }).where(eq(rescueEpisode.id, id)).run();
  expect(week()).toMatchObject({ starts: 0, finished: 0 });
});

test("never more 'without a reminder' or 'no outcome yet' than starts", () => {
  close(started(day(5)), "finished");
  started(day(6, 8));
  const w = week();
  expect(w.withoutReminder).toBeLessThanOrEqual(w.starts);
  expect(w.noOutcome).toBeLessThanOrEqual(w.starts);
});
