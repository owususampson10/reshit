import { reminder, supportPref } from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import { inQuietHours, reminderTime } from "../reminder";
import {
  captureDuty,
  chooseBarrier,
  chooseCue,
  confirmStart,
  keepReminder,
  recordOutcome,
  reminderTapped,
  remindersToCancel,
  startNow,
  startPlan,
  type Ctx,
} from "../usecases";

const NOW = new Date(2026, 11, 1, 10, 0);

describe("reminderTime: when a cue's reminder goes off", () => {
  test("a cue with a date and time goes off then", () => {
    expect(reminderTime("2026-12-02T08:30", NOW, null)).toEqual({
      ok: true,
      value: new Date(2026, 11, 2, 8, 30),
    });
  });
  test("a cue with no time can't have one: there's no moment to go off", () => {
    expect(reminderTime("2026-12-02", NOW, null)).toEqual({ ok: false, error: "needs_time" });
    expect(reminderTime(null, NOW, null)).toEqual({ ok: false, error: "needs_time" });
  });
  test("never in the past", () => {
    expect(reminderTime("2026-12-01T10:00", NOW, null)).toEqual({ ok: false, error: "in_past" });
    expect(reminderTime("2026-12-01T09:00", NOW, null)).toEqual({ ok: false, error: "in_past" });
  });
  test("never in quiet hours", () => {
    const night = { start: "22:00", end: "07:00" };
    expect(reminderTime("2026-12-01T23:30", NOW, night)).toEqual({ ok: false, error: "quiet_hours" });
    expect(reminderTime("2026-12-02T08:30", NOW, night).ok).toBe(true);
  });
});

describe("inQuietHours", () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 1, h, m);
  test("an overnight window covers late evening and early morning", () => {
    const night = { start: "22:00", end: "07:00" };
    expect(inQuietHours(at(22), night)).toBe(true);
    expect(inQuietHours(at(23, 59), night)).toBe(true);
    expect(inQuietHours(at(0), night)).toBe(true);
    expect(inQuietHours(at(6, 59), night)).toBe(true);
    expect(inQuietHours(at(7), night)).toBe(false);
    expect(inQuietHours(at(21, 59), night)).toBe(false);
    expect(inQuietHours(at(12), night)).toBe(false);
  });
  test("a same-day window covers only its hours", () => {
    const lunch = { start: "12:00", end: "13:30" };
    expect(inQuietHours(at(12), lunch)).toBe(true);
    expect(inQuietHours(at(13, 29), lunch)).toBe(true);
    expect(inQuietHours(at(13, 30), lunch)).toBe(false);
    expect(inQuietHours(at(11, 59), lunch)).toBe(false);
  });
  test("no quiet hours, or a broken or empty window, covers nothing", () => {
    expect(inQuietHours(at(23), null)).toBe(false);
    expect(inQuietHours(at(23), { start: "9pm", end: "07:00" })).toBe(false);
    expect(inQuietHours(at(23), { start: "07:00", end: "07:00" })).toBe(false);
  });
});

describe("reminders in the database", () => {
  let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
  let ctx: Ctx;
  beforeEach(async () => {
    const created = await createTestDb();
    sqlite = created.sqlite;
    let nextId = 0;
    ctx = { db: created.db, ownerId: "guest", now: () => NOW, newId: () => `id-${++nextId}` };
  });
  afterEach(() => sqlite.close());

  function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
    if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
    return result.value;
  }
  const STEP = { action: "Open the report", startSignal: "It is open" };
  const rows = () => ctx.db.select().from(reminder).all();

  function waiting(cue: { cueText?: string; date?: string | null; time?: string | null } = {}) {
    const duty = must(captureDuty(ctx, { title: "Report" }));
    const episode = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: null }));
    must(
      chooseCue(ctx, {
        episodeId: episode.id,
        ...STEP,
        cueText: "After breakfast",
        date: "2026-12-02",
        time: "08:30",
        ...cue,
      }),
    );
    return { duty, episode };
  }

  test("keeping a reminder stores the phone's id, once per attempt", () => {
    const { episode } = waiting();
    must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: new Date(2026, 11, 2, 8, 30) }));
    must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n2", fireAt: new Date(2026, 11, 2, 9) }));
    expect(rows()).toMatchObject([{ episodeId: episode.id, notificationId: "n2", tappedAt: null }]);
  });

  test("only a waiting attempt of this owner can keep one", () => {
    const { episode } = waiting();
    expect(keepReminder({ ...ctx, ownerId: "other" }, { episodeId: episode.id, notificationId: "n", fireAt: NOW })).toEqual({ ok: false, error: "not_found" });
    must(startNow(ctx, { episodeId: episode.id }));
    expect(keepReminder(ctx, { episodeId: episode.id, notificationId: "n", fireAt: NOW })).toEqual({ ok: false, error: "not_allowed" });
  });

  test("a tap is recorded only for this owner's open attempt", () => {
    const { episode } = waiting();
    must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
    expect(reminderTapped({ ...ctx, ownerId: "other" }, { episodeId: episode.id })).toEqual({ ok: false, error: "not_found" });
    expect(reminderTapped(ctx, { episodeId: "made-up" })).toEqual({ ok: false, error: "not_found" });
    must(reminderTapped(ctx, { episodeId: episode.id }));
    expect(rows()).toMatchObject([{ tappedAt: NOW.toISOString() }]);
  });

  test("a tapped reminder makes the outcome's prompt source 'reminder'", () => {
    const { episode } = waiting();
    must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
    must(reminderTapped(ctx, { episodeId: episode.id }));
    must(startPlan(ctx, { episodeId: episode.id, ...STEP }));
    must(confirmStart(ctx, { episodeId: episode.id }));
    expect(must(recordOutcome(ctx, { episodeId: episode.id, type: "finished" }))).toMatchObject({ promptSource: "reminder" });
  });

  test("a cue without a tapped reminder makes it 'cue'", () => {
    const { episode } = waiting();
    must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
    must(startNow(ctx, { episodeId: episode.id }));
    must(confirmStart(ctx, { episodeId: episode.id }));
    expect(must(recordOutcome(ctx, { episodeId: episode.id, type: "finished" }))).toMatchObject({ promptSource: "cue" });
  });

  test("no cue at all makes it 'none'", () => {
    const duty = must(captureDuty(ctx, { title: "Report" }));
    const episode = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: null }));
    must(startPlan(ctx, { episodeId: episode.id, ...STEP }));
    must(confirmStart(ctx, { episodeId: episode.id }));
    expect(must(recordOutcome(ctx, { episodeId: episode.id, type: "finished" }))).toMatchObject({ promptSource: "none" });
  });

  describe("chooseCue with a reminder", () => {
    function attempt() {
      const duty = must(captureDuty(ctx, { title: "Report" }));
      return must(chooseBarrier(ctx, { dutyId: duty.id, barrier: null }));
    }
    const cue = (episodeId: string, more: object) =>
      chooseCue(ctx, { episodeId, ...STEP, cueText: "After breakfast", date: null, time: null, ...more });

    test("needs a time to go off at, and saves nothing without one", () => {
      const episode = attempt();
      expect(cue(episode.id, { reminder: true, date: "2026-12-02" })).toEqual({ ok: false, error: "reminder_needs_time" });
      expect(cue(episode.id, { reminder: true })).toEqual({ ok: false, error: "reminder_needs_time" });
      expect(must(cue(episode.id, { reminder: true, time: "11:00" }))).toMatchObject({ cueAt: "2026-12-01T11:00" });
    });

    test("is refused in quiet hours", () => {
      if (!ctx.db.select().from(supportPref).get()) {
        ctx.db.insert(supportPref).values({ id: "p", ownerId: "guest", createdAt: "x", updatedAt: "x", version: 1 } as never).run();
      }
      ctx.db.update(supportPref).set({ quietHours: { start: "22:00", end: "07:00" } }).run();
      const episode = attempt();
      expect(cue(episode.id, { reminder: true, time: "23:00" })).toEqual({ ok: false, error: "reminder_quiet_hours" });
      // Without a reminder, a late cue is fine: nothing will buzz.
      expect(cue(episode.id, { time: "23:00" }).ok).toBe(true);
    });

    test("saving a new cue forgets the old reminder until the new one is kept", () => {
      const episode = attempt();
      must(cue(episode.id, { reminder: true, time: "11:00" }));
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
      // A new time; the phone hasn't scheduled it yet (or failed to).
      must(cue(episode.id, { reminder: true, time: "12:00" }));
      expect(remindersToCancel(ctx, [{ id: "n1", episodeId: episode.id }])).toEqual(["n1"]);
    });

    test("saving the cue with the reminder off forgets the old one", () => {
      const episode = attempt();
      must(cue(episode.id, { reminder: true, time: "11:00" }));
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
      must(cue(episode.id, { time: "11:00" }));
      expect(rows()).toEqual([]);
      expect(remindersToCancel(ctx, [{ id: "n1", episodeId: episode.id }])).toEqual(["n1"]);
    });
  });

  describe("remindersToCancel: what the phone should drop", () => {
    test("keeps the reminder of an attempt still waiting", () => {
      const { episode } = waiting();
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
      expect(remindersToCancel(ctx, [{ id: "n1", episodeId: episode.id }])).toEqual([]);
    });
    test("drops it once the attempt is started or closed", () => {
      const { episode } = waiting();
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
      must(startNow(ctx, { episodeId: episode.id }));
      expect(remindersToCancel(ctx, [{ id: "n1", episodeId: episode.id }])).toEqual(["n1"]);
      must(recordOutcome(ctx, { episodeId: episode.id, type: "deferred" }));
      expect(remindersToCancel(ctx, [{ id: "n1", episodeId: episode.id }])).toEqual(["n1"]);
    });
    test("drops it when the duty is switched", () => {
      const { duty, episode } = waiting();
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
      must(captureDuty(ctx, { title: "Something else", replacing: duty.id }));
      expect(remindersToCancel(ctx, [{ id: "n1", episodeId: episode.id }])).toEqual(["n1"]);
    });
    test("drops one the database never kept, or an old one replaced since", () => {
      const { episode } = waiting();
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n2", fireAt: NOW }));
      expect(
        remindersToCancel(ctx, [
          { id: "n1", episodeId: episode.id },
          { id: "n2", episodeId: episode.id },
          { id: "n3", episodeId: "unknown" },
          { id: "n4", episodeId: null },
        ]),
      ).toEqual(["n1", "n3", "n4"]);
    });
    test("drops another owner's", () => {
      const { episode } = waiting();
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: NOW }));
      expect(remindersToCancel({ ...ctx, ownerId: "other" }, [{ id: "n1", episodeId: episode.id }])).toEqual(["n1"]);
    });
  });
});
