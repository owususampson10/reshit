import {
  EPISODE_STATES,
  OUTCOME_TYPES,
  transition,
  type EpisodeEvent,
  type EpisodeState,
} from "../episode";

const EVENTS: EpisodeEvent[] = [
  { type: "PLAN_VALID" },
  { type: "START_NOW" },
  { type: "CHANGE_PLAN" },
  { type: "CONFIRM_START" },
  ...OUTCOME_TYPES.map((outcome) => ({ type: "CLOSE", outcome }) as const),
];

const label = (e: EpisodeEvent) =>
  e.type === "CLOSE" ? `CLOSE:${e.outcome}` : e.type;

// Every allowed move, written out by hand. Anything not listed must be rejected.
const ALLOWED: Record<EpisodeState, Record<string, EpisodeState>> = {
  DRAFT: {
    PLAN_VALID: "READY",
    "CLOSE:blocked": "CLOSED",
    "CLOSE:deferred": "CLOSED",
    "CLOSE:rested": "CLOSED",
  },
  READY: {
    START_NOW: "ACTIVE",
    "CLOSE:blocked": "CLOSED",
    "CLOSE:deferred": "CLOSED",
    "CLOSE:rested": "CLOSED",
  },
  ACTIVE: {
    CHANGE_PLAN: "READY",
    CONFIRM_START: "STARTED",
    "CLOSE:blocked": "CLOSED",
    "CLOSE:deferred": "CLOSED",
    "CLOSE:rested": "CLOSED",
  },
  STARTED: {
    "CLOSE:finished": "CLOSED",
    "CLOSE:started_only": "CLOSED",
    "CLOSE:blocked": "CLOSED",
    "CLOSE:deferred": "CLOSED",
    "CLOSE:rested": "CLOSED",
  },
  CLOSED: {},
};

const cases = EPISODE_STATES.flatMap((state) =>
  EVENTS.map((event) => ({
    state,
    event,
    name: label(event),
    expected: ALLOWED[state][label(event)],
  })),
);

test.each(cases.filter((c) => c.expected))(
  "$state + $name -> $expected",
  ({ state, event, expected }) => {
    expect(transition(state, event)).toEqual({ ok: true, state: expected });
  },
);

test.each(cases.filter((c) => !c.expected))(
  "$state + $name is rejected",
  ({ state, event }) => {
    expect(transition(state, event).ok).toBe(false);
  },
);

test.each(["finished", "started_only"] as const)(
  "%s before a confirmed start asks for the start first",
  (outcome) => {
    expect(transition("ACTIVE", { type: "CLOSE", outcome })).toEqual({
      ok: false,
      reason: "start_not_confirmed",
    });
  },
);

test.each(EPISODE_STATES)("a timer cannot change %s", (state) => {
  const timer = { type: "TIMER_ENDED" } as unknown as EpisodeEvent;
  expect(transition(state, timer).ok).toBe(false);
});

test("a closed episode stays closed for every event", () => {
  for (const event of EVENTS) {
    expect(transition("CLOSED", event)).toEqual({
      ok: false,
      reason: "already_closed",
    });
  }
});

test.each(EPISODE_STATES)("an unknown outcome cannot close %s", (state) => {
  const close = { type: "CLOSE", outcome: "won" } as unknown as EpisodeEvent;
  expect(transition(state, close).ok).toBe(false);
});
