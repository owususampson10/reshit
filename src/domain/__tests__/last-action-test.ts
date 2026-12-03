import {
  actionPlan,
  outbox,
  outcome,
  rescueEpisode,
  responsibility,
} from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import {
  captureDuty,
  chooseBarrier,
  confirmStart,
  recordOutcome,
  savePlan,
  startNow,
  lastAction,
  startDirect,
  type Ctx,
} from "../usecases";

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;
let clock: number;
const START = Date.parse("2026-12-01T10:00:00.000Z");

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

const tick = (seconds = 1) => (clock += seconds * 1000);
const duties = () => ctx.db.select().from(responsibility).all();
const episodes = () => ctx.db.select().from(rescueEpisode).all();
const plans = () => ctx.db.select().from(actionPlan).all();
const outcomes = () => ctx.db.select().from(outcome).all();
const outboxRows = () => ctx.db.select().from(outbox).all();
const everything = () => ({
  duties: duties(),
  episodes: episodes(),
  plans: plans(),
  outcomes: outcomes(),
  outbox: outboxRows(),
});

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}

const PLAN = { action: "Open report", startSignal: "It is open" };
const newDuty = (title = "Report") => must(captureDuty(ctx, { title }));
const drafted = () =>
  must(chooseBarrier(ctx, { dutyId: newDuty().id, barrier: "unclear" }));
function ready() {
  const e = drafted();
  must(savePlan(ctx, { episodeId: e.id, ...PLAN }));
  return e.id;
}
function active() {
  const id = ready();
  must(startNow(ctx, { episodeId: id }));
  return id;
}
function started() {
  const id = active();
  must(confirmStart(ctx, { episodeId: id }));
  return id;
}
const close = (id: string, type: "finished" | "started_only" | "deferred" | "blocked" | "rested", nextAction?: string) =>
  must(recordOutcome(ctx, { episodeId: id, type, nextAction }));
const dutyId = () => duties()[0].id;
const last = () => lastAction(ctx, { dutyId: dutyId() });

describe("lastAction: what Now shows under Last action", () => {
  test("nothing before any step is written", () => {
    drafted();
    expect(last()).toBeNull();
  });

  test("a written step shows, even before it starts", () => {
    ready();
    expect(last()).toMatchObject({ text: "Open report", kind: "step", outcome: null });
  });

  test("a next action written on Outcome comes first", () => {
    const id = started();
    close(id, "started_only", "Write the summary");
    expect(last()).toMatchObject({ text: "Write the summary", kind: "next_action" });
  });

  test("without a next action, the closed attempt's step shows with its outcome", () => {
    const id = started();
    close(id, "finished");
    expect(last()).toMatchObject({ text: "Open report", kind: "step", outcome: "finished" });
  });

  test("the newest attempt wins", () => {
    const first = started();
    close(first, "deferred", "Old next step");
    tick();
    const e = must(chooseBarrier(ctx, { dutyId: dutyId(), barrier: null }));
    must(savePlan(ctx, { episodeId: e.id, action: "Newer step", startSignal: "Begun" }));
    expect(last()).toMatchObject({ text: "Newer step", kind: "step" });
  });

  test("an attempt with no step yet doesn't hide the one before", () => {
    const first = started();
    close(first, "deferred");
    tick();
    must(chooseBarrier(ctx, { dutyId: dutyId(), barrier: null }));
    expect(last()).toMatchObject({ text: "Open report", outcome: "deferred" });
  });

  test("another owner's attempts are never shown", () => {
    started();
    expect(lastAction({ ...ctx, ownerId: "someone-else" }, { dutyId: dutyId() })).toBeNull();
  });
});

describe("startDirect: Start now on an unfinished step skips the barrier", () => {
  test("opens a new attempt with the same step, active, with no barrier", () => {
    const id = started();
    close(id, "deferred");
    tick();
    const before = outboxRows().length;
    const episode = must(startDirect(ctx, { dutyId: dutyId() }));
    expect(episode).toMatchObject({ state: "ACTIVE", barrier: null, startedAt: null });
    expect(episode.id).not.toBe(id);
    expect(plans().find((p) => p.episodeId === episode.id)).toMatchObject({
      actionText: "Open report",
      startSignal: "It is open",
    });
    expect(outboxRows().length).toBeGreaterThan(before);
  });

  test("a finished step isn't repeated", () => {
    const id = started();
    close(id, "finished");
    const before = everything();
    expect(startDirect(ctx, { dutyId: dutyId() })).toEqual({ ok: false, error: "nothing_to_start" });
    expect(everything()).toEqual(before);
  });

  test("a next action has no start signal yet, so it isn't started directly", () => {
    const id = started();
    close(id, "started_only", "Write the summary");
    expect(startDirect(ctx, { dutyId: dutyId() })).toEqual({ ok: false, error: "nothing_to_start" });
  });

  test("not while an attempt is open", () => {
    started();
    expect(startDirect(ctx, { dutyId: dutyId() })).toEqual({ ok: false, error: "not_allowed" });
  });

  test("only for the current duty", () => {
    const id = started();
    close(id, "deferred");
    expect(startDirect(ctx, { dutyId: "nope" })).toEqual({ ok: false, error: "not_found" });
  });
});
