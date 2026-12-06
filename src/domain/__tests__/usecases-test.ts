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
  changePlan,
  chooseBarrier,
  confirmStart,
  dismissSuggestion,
  markBlocked,
  recordOutcome,
  suggestionShown,
  savePlan,
  startNow,
  startPlan,
  type Ctx,
} from "../usecases";

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;
let clock: number;
const START = Date.parse("2026-12-01T10:00:00.000Z");
const at = (seconds: number) => new Date(START + seconds * 1000).toISOString();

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
const finish = (episodeId: string) =>
  recordOutcome(ctx, { episodeId, type: "finished" });

describe("captureDuty", () => {
  test("saves a trimmed, current duty", () => {
    must(captureDuty(ctx, { title: "  Report ", category: "Work" }));
    expect(duties()).toMatchObject([
      {
        title: "Report",
        category: "Work",
        status: "current",
        ownerId: "guest",
        revision: 1,
        createdAt: at(0),
        updatedAt: at(0),
      },
    ]);
  });

  test.each([
    [{ title: "  " }, "title_blank"],
    [{ title: "a".repeat(161) }, "title_too_long"],
    [{ title: "Report", category: "a".repeat(61) }, "category_too_long"],
  ])("bad text saves nothing (%#)", (input, error) => {
    expect(captureDuty(ctx, input)).toEqual({ ok: false, error });
    expect(duties()).toEqual([]);
    expect(outboxRows()).toEqual([]);
  });

  test("a second duty needs the user to agree to replace the first", () => {
    newDuty();
    const before = everything();
    expect(captureDuty(ctx, { title: "Other" })).toEqual({
      ok: false,
      error: "current_duty_exists",
    });
    expect(everything()).toEqual(before);
  });

  test("switching archives the old duty and closes its open episode as deferred", () => {
    const episodeId = active();
    const old = duties()[0];
    tick();
    const next = must(captureDuty(ctx, { title: "Other", replacing: old.id }));

    expect(duties()).toMatchObject([
      { id: old.id, status: "archived", archivedAt: at(1), revision: 2 },
      { id: next.id, status: "current" },
    ]);
    expect(episodes()).toMatchObject([{ id: episodeId, state: "CLOSED" }]);
    expect(outcomes()).toMatchObject([
      { episodeId, type: "deferred", promptSource: "none", recordedAt: at(1) },
    ]);
  });

  test("switching leaves an already closed episode's outcome alone", () => {
    must(finish(started()));
    must(captureDuty(ctx, { title: "Other", replacing: duties()[0].id }));
    expect(outcomes()).toMatchObject([{ type: "finished" }]);
  });

  test("tapping switch twice replaces only once", () => {
    const old = newDuty();
    must(captureDuty(ctx, { title: "Other", replacing: old.id }));
    const before = everything();
    expect(captureDuty(ctx, { title: "Other", replacing: old.id })).toEqual({
      ok: false,
      error: "duty_changed",
    });
    expect(everything()).toEqual(before);
  });
});

describe("chooseBarrier", () => {
  test("opens a DRAFT with the usual suggestion", () => {
    const duty = newDuty();
    must(chooseBarrier(ctx, { dutyId: duty.id, barrier: "fear" }));
    expect(episodes()).toMatchObject([
      {
        responsibilityId: duty.id,
        barrier: "fear",
        suggestion: "low_stakes_draft",
        state: "DRAFT",
        openedAt: at(0),
        startedAt: null,
        ruleVersion: 1,
      },
    ]);
  });

  test("skipping stores no barrier and no suggestion", () => {
    must(chooseBarrier(ctx, { dutyId: newDuty().id, barrier: null }));
    expect(episodes()).toMatchObject([{ barrier: null, suggestion: null }]);
  });

  test("choosing again before starting changes the same episode", () => {
    const e = drafted();
    must(chooseBarrier(ctx, { dutyId: e.responsibilityId, barrier: "fear" }));
    expect(episodes()).toMatchObject([
      { id: e.id, barrier: "fear", suggestion: "low_stakes_draft" },
    ]);
  });

  test("choosing the same barrier twice saves nothing new", () => {
    const e = drafted();
    const before = everything();
    tick();
    must(
      chooseBarrier(ctx, { dutyId: e.responsibilityId, barrier: "unclear" }),
    );
    expect(everything()).toEqual(before);
  });

  test.each([
    ["ACTIVE", active],
    ["STARTED", started],
  ])("cannot change the barrier once %s", (_state, reach) => {
    reach();
    expect(
      chooseBarrier(ctx, { dutyId: duties()[0].id, barrier: "fear" }),
    ).toEqual({ ok: false, error: "not_allowed" });
  });

  test("the same barrier next time gives a different suggestion", () => {
    must(finish(started()));
    tick();
    const e = must(
      chooseBarrier(ctx, { dutyId: duties()[0].id, barrier: "unclear" }),
    );
    expect(e.suggestion).toBe("one_question");
  });

  test("only the latest episode counts as last time", () => {
    const dutyId = newDuty().id;
    for (const barrier of ["unclear", "fear", "unclear"] as const) {
      tick();
      const e = must(chooseBarrier(ctx, { dutyId, barrier }));
      if (barrier === "unclear") expect(e.suggestion).toBe("visible_output");
      must(recordOutcome(ctx, { episodeId: e.id, type: "deferred" }));
    }
  });

  test("latest goes by date, even if rows were restored in another order", () => {
    const e = drafted();
    must(recordOutcome(ctx, { episodeId: e.id, type: "deferred" }));
    tick();
    const dutyId = e.responsibilityId;
    const later = must(chooseBarrier(ctx, { dutyId, barrier: "fear" }));
    must(recordOutcome(ctx, { episodeId: later.id, type: "deferred" }));
    sqlite.exec(
      `UPDATE rescue_episode SET opened_at = '${at(9)}' WHERE id = '${e.id}'`,
    );
    const next = must(chooseBarrier(ctx, { dutyId, barrier: "unclear" }));
    expect(next.suggestion).toBe("one_question");
  });

  test("another duty's last episode doesn't count", () => {
    drafted();
    const other = must(
      captureDuty(ctx, { title: "Other", replacing: duties()[0].id }),
    );
    tick();
    const e = must(chooseBarrier(ctx, { dutyId: other.id, barrier: "unclear" }));
    expect(e.suggestion).toBe("visible_output");
  });

  test("an archived duty can't be worked on", () => {
    const old = newDuty();
    must(captureDuty(ctx, { title: "Other", replacing: old.id }));
    expect(chooseBarrier(ctx, { dutyId: old.id, barrier: null })).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});

describe("dismissSuggestion", () => {
  function repeated() {
    must(finish(started()));
    tick();
    return must(
      chooseBarrier(ctx, { dutyId: duties()[0].id, barrier: "unclear" }),
    ).id;
  }

  test("goes back to the usual suggestion, once", () => {
    const episodeId = repeated();
    expect(must(dismissSuggestion(ctx, { episodeId })).suggestion).toBe(
      "visible_output",
    );
    const before = everything();
    must(dismissSuggestion(ctx, { episodeId }));
    expect(everything()).toEqual(before);
  });

  test("does nothing when there was no change to dismiss", () => {
    const e = drafted();
    const before = everything();
    must(dismissSuggestion(ctx, { episodeId: e.id }));
    expect(everything()).toEqual(before);
  });

  test("is refused after the start", () => {
    expect(dismissSuggestion(ctx, { episodeId: started() })).toEqual({
      ok: false,
      error: "not_allowed",
    });
  });
});

describe("savePlan", () => {
  test("saves trimmed text and makes the episode READY", () => {
    const e = drafted();
    must(
      savePlan(ctx, {
        episodeId: e.id,
        action: " Open report ",
        startSignal: " It is open ",
      }),
    );
    expect(plans()).toMatchObject([
      { episodeId: e.id, actionText: "Open report", startSignal: "It is open" },
    ]);
    expect(episodes()).toMatchObject([{ state: "READY" }]);
  });

  test.each([
    [{ ...PLAN, action: " " }, "action_blank"],
    [{ ...PLAN, action: "a".repeat(241) }, "action_too_long"],
    [{ ...PLAN, startSignal: " " }, "start_signal_blank"],
    [{ ...PLAN, startSignal: "a".repeat(241) }, "start_signal_too_long"],
  ])("a bad plan saves nothing (%#)", (plan, error) => {
    const e = drafted();
    const before = everything();
    expect(savePlan(ctx, { episodeId: e.id, ...plan })).toEqual({
      ok: false,
      error,
    });
    expect(everything()).toEqual(before);
  });

  test("editing keeps one plan and its cue", () => {
    const episodeId = ready();
    sqlite.exec("UPDATE action_plan SET cue_text = 'After lunch'");
    must(savePlan(ctx, { episodeId, ...PLAN, action: "Write one line" }));
    expect(plans()).toMatchObject([
      { actionText: "Write one line", cueText: "After lunch", revision: 2 },
    ]);
    expect(episodes()).toMatchObject([{ state: "READY" }]);
  });

  test("saving the same plan twice saves nothing new", () => {
    const episodeId = ready();
    const before = everything();
    tick();
    must(savePlan(ctx, { episodeId, ...PLAN }));
    expect(everything()).toEqual(before);
  });

  test.each([
    ["ACTIVE", active],
    ["STARTED", started],
  ])("is refused while %s", (_state, reach) => {
    expect(
      savePlan(ctx, { episodeId: reach(), ...PLAN, action: "New" }),
    ).toEqual({ ok: false, error: "not_allowed" });
  });
});

describe("startPlan (First action's Start now)", () => {
  test("saves the trimmed plan and makes it ACTIVE in one step", () => {
    const e = drafted();
    must(
      startPlan(ctx, {
        episodeId: e.id,
        action: " Open report ",
        startSignal: " It is open ",
      }),
    );
    expect(plans()).toMatchObject([
      { actionText: "Open report", startSignal: "It is open" },
    ]);
    expect(episodes()).toMatchObject([{ state: "ACTIVE", startedAt: null }]);
  });

  test("a double tap saves nothing new", () => {
    const episodeId = drafted().id;
    must(startPlan(ctx, { episodeId, ...PLAN }));
    const before = everything();
    tick();
    must(startPlan(ctx, { episodeId, ...PLAN }));
    expect(everything()).toEqual(before);
  });

  test("coming back while ACTIVE with new words changes the plan", () => {
    const episodeId = active();
    must(startPlan(ctx, { episodeId, ...PLAN, action: "Write one line" }));
    expect(plans()).toMatchObject([{ actionText: "Write one line" }]);
    expect(episodes()).toMatchObject([{ state: "ACTIVE" }]);
  });

  test.each([
    [{ ...PLAN, action: " " }, "action_blank"],
    [{ ...PLAN, startSignal: "a".repeat(241) }, "start_signal_too_long"],
  ])("a bad plan saves nothing (%#)", (plan, error) => {
    const e = drafted();
    const before = everything();
    expect(startPlan(ctx, { episodeId: e.id, ...plan })).toEqual({
      ok: false,
      error,
    });
    expect(everything()).toEqual(before);
  });

  test("is refused after a confirmed start, and once closed", () => {
    const episodeId = started();
    expect(startPlan(ctx, { episodeId, ...PLAN })).toEqual({
      ok: false,
      error: "not_allowed",
    });
    must(finish(episodeId));
    expect(startPlan(ctx, { episodeId, ...PLAN })).toEqual({
      ok: false,
      error: "already_closed",
    });
  });
});

describe("starting", () => {
  test("startNow makes it ACTIVE but is not a confirmed start", () => {
    active();
    expect(episodes()).toMatchObject([{ state: "ACTIVE", startedAt: null }]);
  });

  test("startNow twice saves nothing new", () => {
    const episodeId = active();
    const before = everything();
    tick();
    must(startNow(ctx, { episodeId }));
    expect(everything()).toEqual(before);
  });

  test("startNow needs a plan", () => {
    expect(startNow(ctx, { episodeId: drafted().id })).toEqual({
      ok: false,
      error: "not_allowed",
    });
  });

  test("changePlan goes back to READY, and twice saves nothing new", () => {
    const episodeId = active();
    must(changePlan(ctx, { episodeId }));
    expect(episodes()).toMatchObject([{ state: "READY" }]);
    const before = everything();
    must(changePlan(ctx, { episodeId }));
    expect(everything()).toEqual(before);
  });

  test("confirmStart records when, and a second tap keeps the first time", () => {
    const episodeId = active();
    tick(5);
    must(confirmStart(ctx, { episodeId }));
    const before = everything();
    tick(60);
    must(confirmStart(ctx, { episodeId }));
    expect(episodes()).toMatchObject([{ state: "STARTED", startedAt: at(5) }]);
    expect(everything()).toEqual(before);
  });

  test("confirmStart needs Start now first", () => {
    expect(confirmStart(ctx, { episodeId: ready() })).toEqual({
      ok: false,
      error: "not_allowed",
    });
  });

  test.each([
    ["startNow", startNow],
    ["changePlan", changePlan],
    ["confirmStart", confirmStart],
    ["dismissSuggestion", dismissSuggestion],
  ])("%s is refused once closed", (_name, act) => {
    const episodeId = started();
    must(finish(episodeId));
    const before = everything();
    expect(act(ctx, { episodeId })).toEqual({
      ok: false,
      error: "already_closed",
    });
    expect(everything()).toEqual(before);
  });
});

describe("recordOutcome", () => {
  test("closes the episode and stores trimmed notes", () => {
    const episodeId = started();
    tick();
    must(
      recordOutcome(ctx, {
        episodeId,
        type: "blocked",
        note: " Need the file ",
        nextAction: " Ask Ama ",
      }),
    );
    expect(episodes()).toMatchObject([{ state: "CLOSED" }]);
    expect(outcomes()).toMatchObject([
      {
        episodeId,
        type: "blocked",
        note: "Need the file",
        nextAction: "Ask Ama",
        promptSource: "none",
        recordedAt: at(1),
      },
    ]);
  });

  test("empty notes are stored as nothing", () => {
    must(
      recordOutcome(ctx, {
        episodeId: started(),
        type: "rested",
        note: " ",
        nextAction: "",
      }),
    );
    expect(outcomes()).toMatchObject([{ note: null, nextAction: null }]);
  });

  test.each([
    [{ note: "a".repeat(1001) }, "note_too_long"],
    [{ nextAction: "a".repeat(241) }, "next_action_too_long"],
  ])("text that's too long saves nothing (%#)", (text, error) => {
    const episodeId = started();
    const before = everything();
    expect(
      recordOutcome(ctx, { episodeId, type: "finished", ...text }),
    ).toEqual({ ok: false, error });
    expect(everything()).toEqual(before);
  });

  test("tapping twice leaves one outcome with the first time", () => {
    const episodeId = started();
    must(finish(episodeId));
    const before = everything();
    tick(60);
    must(finish(episodeId));
    expect(everything()).toEqual(before);
  });

  test.each([
    ["type", { type: "rested" as const }],
    ["note", { type: "finished" as const, note: "New" }],
    ["next action", { type: "finished" as const, nextAction: "New" }],
  ])("a different %s after closing is refused", (_what, change) => {
    const episodeId = started();
    must(finish(episodeId));
    expect(recordOutcome(ctx, { episodeId, ...change })).toEqual({
      ok: false,
      error: "already_closed",
    });
    expect(outcomes()).toMatchObject([
      { type: "finished", note: null, nextAction: null },
    ]);
  });

  test.each(["finished", "started_only"] as const)(
    "%s without a start is refused, but can confirm it in the same step",
    (type) => {
      const episodeId = active();
      const before = everything();
      expect(recordOutcome(ctx, { episodeId, type })).toEqual({
        ok: false,
        error: "start_not_confirmed",
      });
      expect(everything()).toEqual(before);

      tick();
      must(recordOutcome(ctx, { episodeId, type, confirmStart: true }));
      expect(episodes()).toMatchObject([{ state: "CLOSED", startedAt: at(1) }]);
    },
  );

  test("confirming in the same step keeps an earlier start time", () => {
    const episodeId = started();
    tick(9);
    must(
      recordOutcome(ctx, { episodeId, type: "finished", confirmStart: true }),
    );
    expect(episodes()).toMatchObject([{ startedAt: at(0) }]);
  });

  test("confirmStart is ignored for outcomes that don't claim a start", () => {
    const episodeId = active();
    must(recordOutcome(ctx, { episodeId, type: "rested", confirmStart: true }));
    expect(episodes()).toMatchObject([{ state: "CLOSED", startedAt: null }]);
  });

  test("can't claim a finish when it was never set going", () => {
    expect(
      recordOutcome(ctx, {
        episodeId: ready(),
        type: "finished",
        confirmStart: true,
      }).ok,
    ).toBe(false);
  });

  test.each(["blocked", "deferred", "rested"] as const)(
    "a DRAFT can close as %s",
    (type) => {
      must(recordOutcome(ctx, { episodeId: drafted().id, type }));
      expect(episodes()).toMatchObject([{ state: "CLOSED" }]);
    },
  );

  test("after closing, the duty can have a new episode", () => {
    must(finish(started()));
    tick();
    must(chooseBarrier(ctx, { dutyId: duties()[0].id, barrier: null }));
    expect(episodes()).toHaveLength(2);
  });
});

describe("rest and blocked paths", () => {
  const pick = (barrier: "need_rest" | "missing_resource") =>
    must(chooseBarrier(ctx, { dutyId: newDuty().id, barrier }));

  test("need rest closes as rested, straight from the barrier", () => {
    const episode = pick("need_rest");
    const rested = must(recordOutcome(ctx, { episodeId: episode.id, type: "rested" }));
    expect(rested.type).toBe("rested");
    expect(episodes()[0].state).toBe("CLOSED");
    expect(episodes()[0].startedAt).toBeNull();
  });

  test("missing something closes as blocked and keeps what is needed", () => {
    const episode = pick("missing_resource");
    const blocked = must(
      markBlocked(ctx, { episodeId: episode.id, need: "  Access to the drive " }),
    );
    expect(blocked).toMatchObject({ type: "blocked", note: "Access to the drive" });
    expect(outcomes()).toHaveLength(1);
    expect(episodes()[0].state).toBe("CLOSED");
    expect(outboxRows().map((r) => r.entity)).toEqual(
      expect.arrayContaining(["outcome"]),
    );
  });

  test("what is needed can't be blank or too long", () => {
    const episode = pick("missing_resource");
    const before = everything();
    expect(markBlocked(ctx, { episodeId: episode.id, need: " \u200B " })).toEqual({
      ok: false,
      error: "need_blank",
    });
    expect(
      markBlocked(ctx, { episodeId: episode.id, need: "x".repeat(241) }),
    ).toEqual({ ok: false, error: "need_too_long" });
    expect(everything()).toEqual(before);
  });

  test("a double tap saves one blocked outcome", () => {
    const episode = pick("missing_resource");
    must(markBlocked(ctx, { episodeId: episode.id, need: "The file" }));
    tick();
    must(markBlocked(ctx, { episodeId: episode.id, need: "The file" }));
    expect(outcomes()).toHaveLength(1);
  });

  test("a closed episode can't be blocked with a different need", () => {
    const episode = pick("missing_resource");
    must(markBlocked(ctx, { episodeId: episode.id, need: "The file" }));
    expect(markBlocked(ctx, { episodeId: episode.id, need: "A key" })).toEqual({
      ok: false,
      error: "already_closed",
    });
  });
});

describe("suggestionShown", () => {
  test("the usual suggestion can't be dismissed", () => {
    const episode = must(
      chooseBarrier(ctx, { dutyId: newDuty().id, barrier: "need_rest" }),
    );
    expect(suggestionShown(ctx, { episodeId: episode.id })).toEqual({
      id: "pause",
      canDismiss: false,
    });
  });

  test("a repeated barrier shows the other one, until dismissed", () => {
    const duty = newDuty();
    const first = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: "need_rest" }));
    must(recordOutcome(ctx, { episodeId: first.id, type: "rested" }));
    tick();
    const second = must(chooseBarrier(ctx, { dutyId: duty.id, barrier: "need_rest" }));
    expect(suggestionShown(ctx, { episodeId: second.id })).toEqual({
      id: "reduce_to_essential",
      canDismiss: true,
    });
    must(dismissSuggestion(ctx, { episodeId: second.id }));
    expect(suggestionShown(ctx, { episodeId: second.id })).toEqual({
      id: "pause",
      canDismiss: false,
    });
  });

  test("skipped or unknown episodes have none", () => {
    const skipped = must(chooseBarrier(ctx, { dutyId: newDuty().id, barrier: null }));
    expect(suggestionShown(ctx, { episodeId: skipped.id })).toBeNull();
    expect(suggestionShown(ctx, { episodeId: "nope" })).toBeNull();
  });
});

describe("outbox", () => {
  test("every change is queued with its base revision and full record", () => {
    const duty = newDuty();
    expect(outboxRows()).toEqual([
      {
        mutationId: expect.any(String),
        entity: "responsibility",
        recordId: duty.id,
        baseRevision: 0,
        payload: duty,
        createdAt: at(0),
        sentAt: null,
      },
    ]);
  });

  test("the newest queued copy of each record matches what's saved", () => {
    const episodeId = started();
    must(finish(episodeId));
    const rows = outboxRows();
    const latest = new Map(rows.map((r) => [r.recordId, r.payload]));
    for (const record of [
      ...duties(),
      ...episodes(),
      ...plans(),
      ...outcomes(),
    ]) {
      expect(latest.get(record.id)).toEqual(record);
    }
    // Nothing was sent, so each record has one copy, based on revision 0.
    expect(
      rows
        .filter((r) => r.recordId === episodeId)
        .map((r) => r.baseRevision),
    ).toEqual([0]);
    expect(new Set(rows.map((r) => r.recordId)).size).toBe(rows.length);
  });
});

describe("all or nothing: if queuing fails, nothing is saved", () => {
  // The number is how many rows each action queues.
  const cases: [string, number, () => () => unknown][] = [
    ["capture", 1, () => () => captureDuty(ctx, { title: "Report" })],
    [
      "switch", 4,
      () => {
        active();
        const replacing = duties()[0].id;
        return () => captureDuty(ctx, { title: "Other", replacing });
      },
    ],
    [
      "barrier", 1,
      () => {
        const dutyId = newDuty().id;
        return () => chooseBarrier(ctx, { dutyId, barrier: "fear" });
      },
    ],
    [
      "plan", 2,
      () => {
        const episodeId = drafted().id;
        return () => savePlan(ctx, { episodeId, ...PLAN });
      },
    ],
    [
      "start", 1,
      () => {
        const episodeId = ready();
        return () => startNow(ctx, { episodeId });
      },
    ],
    [
      "plan and start", 3,
      () => {
        const episodeId = drafted().id;
        return () => startPlan(ctx, { episodeId, ...PLAN });
      },
    ],
    [
      "confirm", 1,
      () => {
        const episodeId = active();
        return () => confirmStart(ctx, { episodeId });
      },
    ],
    [
      "outcome", 2,
      () => {
        const episodeId = active();
        return () =>
          recordOutcome(ctx, {
            episodeId,
            type: "finished",
            confirmStart: true,
          });
      },
    ],
  ];

  test.each(cases)("%s", (_name, queued, arrange) => {
    const act = arrange();
    const before = everything();
    // Refuses the LAST row it queues, so every earlier write has to be undone.
    // Older copies are replaced, so it counts writes, not rows.
    sqlite.exec(
      `CREATE TEMP TABLE tries (n INTEGER); INSERT INTO tries VALUES (0);
       CREATE TEMP TRIGGER refuse BEFORE INSERT ON outbox BEGIN
         UPDATE tries SET n = n + 1;
         SELECT RAISE(ABORT, 'no room') WHERE (SELECT n FROM tries) >= ${queued};
       END`,
    );
    expect(act).toThrow(/no room/);
    expect(everything()).toEqual(before);

    sqlite.exec(
      `DROP TRIGGER refuse; UPDATE tries SET n = 0;
       CREATE TEMP TRIGGER count AFTER INSERT ON outbox BEGIN UPDATE tries SET n = n + 1; END`,
    );
    act();
    expect(sqlite.prepare("SELECT n FROM tries").get()).toEqual({ n: queued });
  });
});

describe("someone else's records", () => {
  test.each([
    ["chooseBarrier", (c: Ctx) => chooseBarrier(c, { dutyId: duties()[0].id, barrier: "fear" })],
    ["captureDuty replacing", (c: Ctx) => captureDuty(c, { title: "X", replacing: duties()[0].id })],
    ["dismissSuggestion", (c: Ctx) => dismissSuggestion(c, { episodeId: episodes()[0].id })],
    ["savePlan", (c: Ctx) => savePlan(c, { episodeId: episodes()[0].id, ...PLAN })],
    ["startNow", (c: Ctx) => startNow(c, { episodeId: episodes()[0].id })],
    ["startPlan", (c: Ctx) => startPlan(c, { episodeId: episodes()[0].id, ...PLAN, action: "New" })],
    ["changePlan", (c: Ctx) => changePlan(c, { episodeId: episodes()[0].id })],
    ["confirmStart", (c: Ctx) => confirmStart(c, { episodeId: episodes()[0].id })],
    ["recordOutcome", (c: Ctx) => recordOutcome(c, { episodeId: episodes()[0].id, type: "rested" })],
    ["markBlocked", (c: Ctx) => markBlocked(c, { episodeId: episodes()[0].id, need: "A file" })],
  ])("%s can't reach them", (_name, act) => {
    active();
    const before = everything();
    expect(act({ ...ctx, ownerId: "stranger" }).ok).toBe(false);
    expect(everything()).toEqual(before);
  });

  test("deleted episodes can't be reached", () => {
    const episodeId = ready();
    sqlite.exec(`UPDATE rescue_episode SET deleted_at = '${at(0)}'`);
    expect(startNow(ctx, { episodeId })).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});
