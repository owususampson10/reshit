import { actionPlan, outbox, rescueEpisode } from "../../db/schema";
import { createTestDb } from "../../db/testing/test-db";
import { cueAtFor, describeCue } from "../cue";
import {
  captureDuty,
  changePlan,
  chooseBarrier,
  chooseCue,
  confirmStart,
  planFor,
  startNow,
  startPlan,
  type Ctx,
} from "../usecases";

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;
// A local 10:00 on 1 Dec 2026, whatever the test machine's time zone.
const NOW = new Date(2026, 11, 1, 10, 0);

beforeEach(async () => {
  const created = await createTestDb();
  sqlite = created.sqlite;
  let nextId = 0;
  ctx = { db: created.db, ownerId: "guest", now: () => NOW, newId: () => `id-${++nextId}` };
});
afterEach(() => sqlite.close());

const episodes = () => ctx.db.select().from(rescueEpisode).all();
const plans = () => ctx.db.select().from(actionPlan).all();
const outboxRows = () => ctx.db.select().from(outbox).all();

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }) {
  if (!result.ok) throw new Error(`expected ok, got ${result.error}`);
  return result.value;
}

function openAttempt() {
  const duty = must(captureDuty(ctx, { title: "Report" }));
  return must(chooseBarrier(ctx, { dutyId: duty.id, barrier: "unpleasant" }));
}

const STEP = { action: "open the report", startSignal: "It is open" };
const cue = (episodeId: string, more: Partial<Parameters<typeof chooseCue>[1]> = {}) =>
  chooseCue(ctx, { episodeId, ...STEP, cueText: "After breakfast", date: null, time: null, ...more });

describe("cueAtFor: when the cue is, as local date-time text", () => {
  test("nothing picked is no time at all", () => {
    expect(cueAtFor(null, null, NOW)).toEqual({ ok: true, value: null });
  });
  test("a date alone is that day", () => {
    expect(cueAtFor("2026-12-02", null, NOW)).toEqual({ ok: true, value: "2026-12-02" });
    expect(cueAtFor("2026-12-01", null, NOW)).toEqual({ ok: true, value: "2026-12-01" });
  });
  test("a date and a time join up", () => {
    expect(cueAtFor("2026-12-01", "10:30", NOW)).toEqual({ ok: true, value: "2026-12-01T10:30" });
  });
  test("a time alone is the next time the clock reads it", () => {
    expect(cueAtFor(null, "10:30", NOW)).toEqual({ ok: true, value: "2026-12-01T10:30" });
    expect(cueAtFor(null, "08:30", NOW)).toEqual({ ok: true, value: "2026-12-02T08:30" });
    expect(cueAtFor(null, "10:00", NOW)).toEqual({ ok: true, value: "2026-12-02T10:00" });
  });
  test("a day or a time already gone is refused", () => {
    expect(cueAtFor("2026-11-30", null, NOW)).toEqual({ ok: false, error: "in_past" });
    expect(cueAtFor("2026-12-01", "09:59", NOW)).toEqual({ ok: false, error: "in_past" });
    expect(cueAtFor("2026-12-01", "10:00", NOW)).toEqual({ ok: false, error: "in_past" });
  });
  test("made-up dates and times are refused", () => {
    expect(cueAtFor("2026-02-30", null, NOW)).toEqual({ ok: false, error: "invalid" });
    expect(cueAtFor("2026-12-02", "25:00", NOW)).toEqual({ ok: false, error: "invalid" });
    expect(cueAtFor("tomorrow", null, NOW)).toEqual({ ok: false, error: "invalid" });
  });
});

describe("describeCue: the if/then sentence", () => {
  test("joins the situation and the step", () => {
    expect(describeCue("After breakfast", "open the report")).toBe(
      "After breakfast, I will open the report.",
    );
  });
  test("doesn't double the comma or the full stop", () => {
    expect(describeCue("After breakfast,", "Open the report.")).toBe(
      "After breakfast, I will open the report.",
    );
  });
  test("keeps a capital that isn't just the start of a sentence", () => {
    expect(describeCue("At 9", "Email Sam")).toBe("At 9, I will email Sam.");
    expect(describeCue("At 9", "PR review")).toBe("At 9, I will PR review.");
  });
});

describe("chooseCue: Use this cue", () => {
  test("saves the step and the cue together, ready to start later", () => {
    const episode = openAttempt();
    const plan = must(cue(episode.id, { date: "2026-12-02", time: "08:30" }));
    expect(plan).toMatchObject({
      actionText: "open the report",
      startSignal: "It is open",
      cueText: "After breakfast",
      cueAt: "2026-12-02T08:30",
    });
    expect(episodes()).toMatchObject([{ state: "READY", startedAt: null }]);
    expect(outboxRows().map((row) => row.entity)).toContain("action_plan");
  });

  test("the situation alone is enough, and a trailing comma is dropped", () => {
    const episode = openAttempt();
    expect(must(cue(episode.id, { cueText: "  After lunch, " }))).toMatchObject({
      cueText: "After lunch",
      cueAt: null,
    });
  });

  test("a time alone is enough", () => {
    const episode = openAttempt();
    expect(must(cue(episode.id, { cueText: "", time: "18:00" }))).toMatchObject({
      cueText: null,
      cueAt: "2026-12-01T18:00",
    });
  });

  test("an empty cue is refused, and nothing is saved", () => {
    const episode = openAttempt();
    expect(cue(episode.id, { cueText: "  " })).toEqual({ ok: false, error: "cue_empty" });
    expect(plans()).toEqual([]);
    expect(episodes()).toMatchObject([{ state: "DRAFT" }]);
  });

  test("a time already gone is refused", () => {
    const episode = openAttempt();
    expect(cue(episode.id, { date: "2026-12-01", time: "09:00" })).toEqual({
      ok: false,
      error: "cue_in_past",
    });
    expect(plans()).toEqual([]);
  });

  test("a long situation is refused", () => {
    const episode = openAttempt();
    expect(cue(episode.id, { cueText: "a".repeat(241) })).toEqual({
      ok: false,
      error: "cue_too_long",
    });
  });

  test("the step's own rules still apply", () => {
    const episode = openAttempt();
    expect(cue(episode.id, { action: " " })).toEqual({ ok: false, error: "action_blank" });
  });

  test("changing the cue later updates the same plan", () => {
    const episode = openAttempt();
    must(cue(episode.id));
    must(cue(episode.id, { cueText: "After lunch", date: "2026-12-03" }));
    expect(plans()).toMatchObject([{ cueText: "After lunch", cueAt: "2026-12-03", revision: 2 }]);
  });

  test("clearing the date and time removes them", () => {
    const episode = openAttempt();
    must(cue(episode.id, { date: "2026-12-03", time: "09:00" }));
    must(cue(episode.id));
    expect(plans()).toMatchObject([{ cueText: "After breakfast", cueAt: null }]);
  });

  test("the same cue twice changes nothing", () => {
    const episode = openAttempt();
    must(cue(episode.id));
    const before = outboxRows().length;
    must(cue(episode.id));
    expect(outboxRows()).toHaveLength(before);
  });

  test("after Change plan, an active attempt can take a cue instead", () => {
    const episode = openAttempt();
    must(startPlan(ctx, { episodeId: episode.id, ...STEP }));
    must(changePlan(ctx, { episodeId: episode.id }));
    must(startNow(ctx, { episodeId: episode.id }));
    must(cue(episode.id));
    expect(episodes()).toMatchObject([{ state: "READY" }]);
  });

  test("a confirmed start can't be turned into a cue", () => {
    const episode = openAttempt();
    must(startPlan(ctx, { episodeId: episode.id, ...STEP }));
    must(confirmStart(ctx, { episodeId: episode.id }));
    expect(cue(episode.id)).toEqual({ ok: false, error: "not_allowed" });
  });

  test("Start now later keeps the cue on the plan", () => {
    const episode = openAttempt();
    must(cue(episode.id, { date: "2026-12-02" }));
    must(startPlan(ctx, { episodeId: episode.id, ...STEP }));
    expect(planFor(ctx, { episodeId: episode.id })).toMatchObject({
      cueText: "After breakfast",
      cueAt: "2026-12-02",
    });
  });

  test("someone else's attempt isn't found", () => {
    const episode = openAttempt();
    expect(chooseCue({ ...ctx, ownerId: "other" }, {
      episodeId: episode.id, ...STEP, cueText: "x", date: null, time: null,
    })).toEqual({ ok: false, error: "not_found" });
  });
});
