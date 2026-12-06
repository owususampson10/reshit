import { actionPlan, outbox, reminder, supportPref } from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import { startAsGuest } from "../guest";
import {
  declineSupportOffer,
  setSupportLevel,
  supportLevel,
  supportOffer,
} from "../support";
import {
  captureDuty,
  chooseBarrier,
  chooseCue,
  confirmStart,
  keepReminder,
  recordOutcome,
  returnMessageWanted,
  savePlan,
  setReturnMessage,
  startNow,
  type Ctx,
} from "../usecases";

// RS11: Guided, Light or Independent. The app offers less help once, after 3
// confirmed starts, and only the user can change the level.

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;
let clock: Date;
let dutyId: string;
const STEP = { action: "Open the report", startSignal: "It is open" };

beforeEach(async () => {
  const created = await createTestDb();
  sqlite = created.sqlite;
  clock = new Date(2026, 11, 5, 9, 0);
  let n = 0;
  const base = { db: created.db, now: () => clock, newId: () => `id-${++n}` };
  ctx = { ...base, ownerId: startAsGuest(base) };
  dutyId = must(captureDuty(ctx, { title: "Report" })).id;
});
afterEach(() => sqlite.close());

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}
const later = () => {
  clock = new Date(clock.getTime() + 60 * 60 * 1000);
};
/** One attempt, confirmed as started with "I've started", then closed. */
function confirmedStart() {
  later();
  const e = must(chooseBarrier(ctx, { dutyId, barrier: null }));
  must(savePlan(ctx, { episodeId: e.id, ...STEP }));
  must(startNow(ctx, { episodeId: e.id }));
  must(confirmStart(ctx, { episodeId: e.id }));
  must(recordOutcome(ctx, { episodeId: e.id, type: "started_only" }));
}
/** One attempt made active but never confirmed, then closed as rested. */
function unconfirmed() {
  later();
  const e = must(chooseBarrier(ctx, { dutyId, barrier: null }));
  must(savePlan(ctx, { episodeId: e.id, ...STEP }));
  must(startNow(ctx, { episodeId: e.id }));
  must(recordOutcome(ctx, { episodeId: e.id, type: "rested" }));
}
const profile = () => ctx.db.select().from(supportPref).get()!;

test("a new guest is Guided, by default, with nothing offered", () => {
  expect(supportLevel(ctx)).toBe("guided");
  expect(profile().supportOrigin).toBe("default");
  expect(supportOffer(ctx)).toBeNull();
});

describe("the offer", () => {
  test("comes after 3 confirmed starts, and offers the next lighter level", () => {
    confirmedStart();
    confirmedStart();
    expect(supportOffer(ctx)).toBeNull();
    confirmedStart();
    expect(supportOffer(ctx)).toBe("light");
  });

  test("counts only starts the user confirmed", () => {
    confirmedStart();
    confirmedStart();
    unconfirmed();
    unconfirmed();
    expect(supportOffer(ctx)).toBeNull();
  });

  test("never changes the level by itself", () => {
    for (let i = 0; i < 6; i++) confirmedStart();
    expect(supportLevel(ctx)).toBe("guided");
    expect(profile().supportOrigin).toBe("default");
  });

  test("declining keeps the level, and the offer doesn't come back", () => {
    for (let i = 0; i < 3; i++) confirmedStart();
    must(declineSupportOffer(ctx));
    expect(supportLevel(ctx)).toBe("guided");
    for (let i = 0; i < 5; i++) confirmedStart();
    expect(supportOffer(ctx)).toBeNull();
  });

  test("declining twice is saved once", () => {
    for (let i = 0; i < 3; i++) confirmedStart();
    const queuedNow = () => ctx.db.select().from(outbox).all();
    const before = queuedNow();
    must(declineSupportOffer(ctx));
    const once = queuedNow();
    expect(once).not.toEqual(before);
    must(declineSupportOffer(ctx));
    expect(queuedNow()).toEqual(once);
  });

  test("declining with nothing offered changes nothing", () => {
    expect(declineSupportOffer(ctx)).toEqual({ ok: false, error: "no_offer" });
  });

  test("accepted, it records that the level came from the offer", () => {
    for (let i = 0; i < 3; i++) confirmedStart();
    must(setSupportLevel(ctx, { level: "light", origin: "offer" }));
    expect(supportLevel(ctx)).toBe("light");
    expect(profile().supportOrigin).toBe("offer");
  });

  test("after a change, it needs 3 new starts at the new level", () => {
    for (let i = 0; i < 3; i++) confirmedStart();
    must(setSupportLevel(ctx, { level: "light", origin: "offer" }));
    expect(supportOffer(ctx)).toBeNull();
    for (let i = 0; i < 2; i++) confirmedStart();
    expect(supportOffer(ctx)).toBeNull();
    confirmedStart();
    expect(supportOffer(ctx)).toBe("independent");
  });

  test("there is nothing lighter than Independent", () => {
    must(setSupportLevel(ctx, { level: "independent", origin: "user" }));
    for (let i = 0; i < 4; i++) confirmedStart();
    expect(supportOffer(ctx)).toBeNull();
  });

  test("can't be accepted when it isn't due", () => {
    expect(setSupportLevel(ctx, { level: "light", origin: "offer" })).toEqual({
      ok: false,
      error: "no_offer",
    });
    expect(supportLevel(ctx)).toBe("guided");
  });
});

describe("changing the level", () => {
  test("the user can move either way at any time, and it records that it was them", () => {
    must(setSupportLevel(ctx, { level: "independent", origin: "user" }));
    expect(profile()).toMatchObject({ level: "independent", supportOrigin: "user" });
    must(setSupportLevel(ctx, { level: "guided", origin: "user" }));
    expect(profile()).toMatchObject({ level: "guided", supportOrigin: "user" });
  });

  test("saving the same level again changes nothing", () => {
    must(setSupportLevel(ctx, { level: "light", origin: "user" }));
    const before = ctx.db.select().from(outbox).all().length;
    const revision = profile().revision;
    must(setSupportLevel(ctx, { level: "light", origin: "user" }));
    expect(ctx.db.select().from(outbox).all().length).toBe(before);
    expect(profile().revision).toBe(revision);
  });

  test("a level that doesn't exist is refused", () => {
    expect(setSupportLevel(ctx, { level: "max" as never, origin: "user" })).toEqual({
      ok: false,
      error: "invalid",
    });
  });

  test("only the guest's own profile", () => {
    expect(setSupportLevel({ ...ctx, ownerId: "other" }, { level: "light", origin: "user" })).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  test("leaving Guided removes waiting reminders, but keeps the cue", () => {
    const e = must(chooseBarrier(ctx, { dutyId, barrier: null }));
    must(chooseCue(ctx, { episodeId: e.id, ...STEP, cueText: "After coffee", date: "2026-12-05", time: "11:00", reminder: true }));
    must(keepReminder(ctx, { episodeId: e.id, notificationId: "n1", fireAt: new Date(2026, 11, 5, 11, 0) }));

    must(setSupportLevel(ctx, { level: "light", origin: "user" }));

    expect(ctx.db.select().from(reminder).all()).toEqual([]);
    expect(ctx.db.select().from(actionPlan).all()).toMatchObject([
      { cueText: "After coffee", cueAt: "2026-12-05T11:00" },
    ]);
  });

  test("leaving Guided turns off the return message, and coming back restores it", () => {
    must(setReturnMessage(ctx, { on: true }));
    must(setSupportLevel(ctx, { level: "light", origin: "user" }));
    expect(returnMessageWanted(ctx)).toBe(false);
    must(setSupportLevel(ctx, { level: "guided", origin: "user" }));
    expect(returnMessageWanted(ctx)).toBe(true);
  });
});

describe("below Guided, no reminders", () => {
  test("a cue can be saved, but not with a reminder", () => {
    must(setSupportLevel(ctx, { level: "light", origin: "user" }));
    const e = must(chooseBarrier(ctx, { dutyId, barrier: null }));
    const cue = { episodeId: e.id, ...STEP, cueText: "After coffee", date: "2026-12-05", time: "11:00" };
    expect(chooseCue(ctx, { ...cue, reminder: true })).toEqual({ ok: false, error: "reminder_off" });
    must(chooseCue(ctx, cue));
    expect(
      keepReminder(ctx, { episodeId: e.id, notificationId: "n1", fireAt: new Date(2026, 11, 5, 11, 0) }),
    ).toEqual({ ok: false, error: "not_allowed" });
  });
});
