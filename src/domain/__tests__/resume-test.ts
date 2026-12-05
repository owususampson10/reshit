import { actionPlan, outbox, reminder, supportPref } from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import { startAsGuest } from "../guest";
import {
  AWAY_MS,
  cueMissed,
  returnMessageAt,
  returnView,
} from "../resume";
import {
  captureDuty,
  chooseBarrier,
  chooseCue,
  confirmStart,
  keepReminder,
  recordOutcome,
  remindersToCancel,
  removeCueTime,
  returnMessageWanted,
  savePlan,
  setReturnMessage,
  startNow,
  type Ctx,
} from "../usecases";

const DAY = 24 * 60 * 60 * 1000;

describe("cueMissed: a cue whose moment has gone", () => {
  const now = new Date(2026, 11, 5, 10, 0);
  test("a time that has passed is missed; one still to come is not", () => {
    expect(cueMissed("2026-12-05T09:59", now)).toBe(true);
    expect(cueMissed("2026-12-05T10:00", now)).toBe(true);
    expect(cueMissed("2026-12-05T10:01", now)).toBe(false);
  });
  test("a day with no time is missed only once that whole day is over", () => {
    expect(cueMissed("2026-12-05", now)).toBe(false);
    expect(cueMissed("2026-12-04", now)).toBe(true);
    expect(cueMissed("2026-12-04", new Date(2026, 11, 4, 23, 59))).toBe(false);
  });
  test("a cue with no date, or one that can't be read, is never missed", () => {
    expect(cueMissed(null, now)).toBe(false);
    expect(cueMissed("not a date", now)).toBe(false);
  });
});

describe("returnMessageAt: when the one gentle return message goes off", () => {
  const from = new Date(2026, 11, 5, 10, 0);
  test("a week after the app was last opened", () => {
    expect(returnMessageAt(from, null)).toEqual(new Date(2026, 11, 12, 10, 0));
  });
  test("a time in quiet hours moves to when they end, never earlier", () => {
    const night = { start: "22:00", end: "07:00" };
    expect(returnMessageAt(new Date(2026, 11, 5, 23, 30), night)).toEqual(
      new Date(2026, 11, 13, 7, 0),
    );
    expect(returnMessageAt(new Date(2026, 11, 5, 3, 0), night)).toEqual(
      new Date(2026, 11, 12, 7, 0),
    );
    const lunch = { start: "09:00", end: "11:00" };
    expect(returnMessageAt(from, lunch)).toEqual(new Date(2026, 11, 12, 11, 0));
  });
});

describe("in the database", () => {
  let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
  let ctx: Ctx;
  let clock: number;
  const START = new Date(2026, 11, 1, 10, 0).getTime();

  beforeEach(async () => {
    const created = await createTestDb();
    sqlite = created.sqlite;
    clock = START;
    let nextId = 0;
    ctx = {
      db: created.db,
      ownerId: "guest",
      now: () => new Date(clock),
      newId: () => `id-${++nextId}`,
    };
  });
  afterEach(() => sqlite.close());

  function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
    if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
    return result.value;
  }
  const STEP = { action: "Open the report", startSignal: "It is open" };
  const duty = () => must(captureDuty(ctx, { title: "Report" }));
  function readyAttempt() {
    const d = duty();
    const e = must(chooseBarrier(ctx, { dutyId: d.id, barrier: null }));
    must(savePlan(ctx, { episodeId: e.id, ...STEP }));
    return { duty: d, episode: e };
  }
  function cued(time = "11:00") {
    const d = duty();
    const e = must(chooseBarrier(ctx, { dutyId: d.id, barrier: null }));
    must(chooseCue(ctx, { episodeId: e.id, ...STEP, cueText: "After coffee", date: "2026-12-01", time }));
    return { duty: d, episode: e };
  }
  const view = (dutyId: string) => returnView(ctx, { dutyId });

  describe("returnView: Now or Resume", () => {
    test("an attempt left active or started is interrupted: continue it", () => {
      const { duty: d, episode } = readyAttempt();
      must(startNow(ctx, { episodeId: episode.id }));
      expect(view(d.id)).toEqual({
        kind: "resume",
        reason: "interrupted",
        nextAction: STEP.action,
        missedCue: null,
      });
      must(confirmStart(ctx, { episodeId: episode.id }));
      expect(view(d.id)).toMatchObject({ reason: "interrupted" });
    });

    test("a waiting step whose cue time has passed shows the missed cue", () => {
      const { duty: d, episode } = cued("11:00");
      expect(view(d.id)).toEqual({ kind: "now" });
      clock += 61 * 60 * 1000;
      expect(view(d.id)).toEqual({
        kind: "resume",
        reason: "missed_cue",
        nextAction: STEP.action,
        missedCue: { episodeId: episode.id },
      });
    });

    test("a waiting step with no time, or a time still to come, is plain Now", () => {
      const { duty: d } = readyAttempt();
      expect(view(d.id)).toEqual({ kind: "now" });
    });

    test("after 7 days with nothing saved: one next action, no backlog", () => {
      const d = duty();
      const e = must(chooseBarrier(ctx, { dutyId: d.id, barrier: null }));
      must(savePlan(ctx, { episodeId: e.id, ...STEP }));
      must(startNow(ctx, { episodeId: e.id }));
      must(confirmStart(ctx, { episodeId: e.id }));
      must(recordOutcome(ctx, { episodeId: e.id, type: "started_only", nextAction: "Write the headings" }));

      clock += AWAY_MS - 60_000;
      expect(view(d.id)).toEqual({ kind: "now" });
      clock += 60_000;
      expect(view(d.id)).toEqual({
        kind: "resume",
        reason: "away",
        nextAction: "Write the headings",
        missedCue: null,
      });
    });

    test("away with nothing to show stays on plain Now, never an empty Resume", () => {
      const d = duty();
      clock += 30 * DAY;
      expect(view(d.id)).toEqual({ kind: "now" });
    });

    test("anything saved since counts as being back", () => {
      const { duty: d, episode } = readyAttempt();
      clock += 8 * DAY;
      expect(view(d.id)).toMatchObject({ reason: "away" });
      must(savePlan(ctx, { episodeId: episode.id, action: "Open it", startSignal: "Open" }));
      expect(view(d.id)).toEqual({ kind: "now" });
    });

    test("an interruption wins over a long time away", () => {
      const { duty: d, episode } = readyAttempt();
      must(startNow(ctx, { episodeId: episode.id }));
      clock += 9 * DAY;
      expect(view(d.id)).toMatchObject({ reason: "interrupted", nextAction: STEP.action });
    });

    test("a missed cue after a long time away still offers to fix the cue", () => {
      const { duty: d, episode } = cued("11:00");
      clock += 9 * DAY;
      expect(view(d.id)).toMatchObject({ reason: "missed_cue", missedCue: { episodeId: episode.id } });
    });

    test("another owner's duty is plain Now", () => {
      const { duty: d, episode } = readyAttempt();
      must(startNow(ctx, { episodeId: episode.id }));
      expect(returnView({ ...ctx, ownerId: "other" }, { dutyId: d.id })).toEqual({ kind: "now" });
    });
  });

  describe("removeCueTime: drop a missed cue's time", () => {
    test("clears the time and its reminder, keeps the words and the step", () => {
      const { duty: d, episode } = cued("11:00");
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: new Date(2026, 11, 1, 11) }));
      clock += 2 * 60 * 60 * 1000;
      must(removeCueTime(ctx, { episodeId: episode.id }));

      expect(ctx.db.select().from(actionPlan).all()).toMatchObject([
        { cueText: "After coffee", cueAt: null, actionText: STEP.action },
      ]);
      expect(ctx.db.select().from(reminder).all()).toEqual([]);
      expect(remindersToCancel(ctx, [{ id: "n1", episodeId: episode.id }])).toEqual(["n1"]);
      expect(view(d.id)).toEqual({ kind: "now" });
    });

    test("is queued for sync once, and a second tap changes nothing", () => {
      const { episode } = cued("11:00");
      const before = ctx.db.select().from(outbox).all().length;
      must(removeCueTime(ctx, { episodeId: episode.id }));
      must(removeCueTime(ctx, { episodeId: episode.id }));
      expect(ctx.db.select().from(outbox).all().length).toBe(before + 1);
    });

    test("only for this owner's attempt that hasn't started", () => {
      const { episode } = cued("11:00");
      expect(removeCueTime({ ...ctx, ownerId: "other" }, { episodeId: episode.id })).toEqual({ ok: false, error: "not_found" });
      must(startNow(ctx, { episodeId: episode.id }));
      expect(removeCueTime(ctx, { episodeId: episode.id })).toEqual({ ok: false, error: "not_allowed" });
    });

    test("never schedules anything new: no snooze, no repeat", () => {
      const { episode } = cued("11:00");
      must(keepReminder(ctx, { episodeId: episode.id, notificationId: "n1", fireAt: new Date(2026, 11, 1, 11) }));
      must(removeCueTime(ctx, { episodeId: episode.id }));
      expect(ctx.db.select().from(reminder).all()).toEqual([]);
    });
  });

  describe("the return message", () => {
    test("is off until the user opts in, and can be switched off again", () => {
      startAsGuest(ctx);
      ctx = { ...ctx, ownerId: ctx.db.select().from(supportPref).get()!.ownerId };
      expect(returnMessageWanted(ctx)).toBe(false);
      must(setReturnMessage(ctx, { on: true }));
      expect(returnMessageWanted(ctx)).toBe(true);
      must(setReturnMessage(ctx, { on: false }));
      expect(returnMessageWanted(ctx)).toBe(false);
    });

    test("is never cancelled by the reminder clean-up", () => {
      expect(
        remindersToCancel(ctx, [
          { id: "return-message", episodeId: null, kind: "return" },
          { id: "stray", episodeId: null },
        ]),
      ).toEqual(["stray"]);
    });
  });
});
