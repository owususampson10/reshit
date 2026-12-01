export const EPISODE_STATES = [
  "DRAFT",
  "READY",
  "ACTIVE",
  "STARTED",
  "CLOSED",
] as const;
export type EpisodeState = (typeof EPISODE_STATES)[number];

export const OUTCOME_TYPES = [
  "finished",
  "started_only",
  "blocked",
  "deferred",
  "rested",
] as const;
export type OutcomeType = (typeof OUTCOME_TYPES)[number];

/** Everything that can move an episode. There is deliberately no timer event. */
export type EpisodeEvent =
  | { type: "PLAN_VALID" }
  | { type: "START_NOW" }
  | { type: "CHANGE_PLAN" }
  | { type: "CONFIRM_START" }
  | { type: "CLOSE"; outcome: OutcomeType };

export type TransitionResult =
  | { ok: true; state: EpisodeState }
  | {
      ok: false;
      reason: "not_allowed" | "start_not_confirmed" | "already_closed";
    };

const MOVES: Record<
  EpisodeState,
  Partial<Record<Exclude<EpisodeEvent["type"], "CLOSE">, EpisodeState>>
> = {
  DRAFT: { PLAN_VALID: "READY" },
  READY: { START_NOW: "ACTIVE" },
  ACTIVE: { CHANGE_PLAN: "READY", CONFIRM_START: "STARTED" },
  STARTED: {},
  CLOSED: {},
};

/** These two claim the user began, so they need a confirmed start. */
const NEEDS_START: readonly OutcomeType[] = ["finished", "started_only"];

export function transition(
  state: EpisodeState,
  event: EpisodeEvent,
): TransitionResult {
  if (state === "CLOSED") return { ok: false, reason: "already_closed" };

  if (event.type === "CLOSE") {
    if (!OUTCOME_TYPES.includes(event.outcome)) {
      return { ok: false, reason: "not_allowed" };
    }
    if (state !== "STARTED" && NEEDS_START.includes(event.outcome)) {
      return { ok: false, reason: "start_not_confirmed" };
    }
    // The brief only names READY and ACTIVE for early closing, but its rest,
    // blocked and "choose another duty" paths also close a DRAFT.
    return { ok: true, state: "CLOSED" };
  }

  const next = MOVES[state][event.type];
  return next
    ? { ok: true, state: next }
    : { ok: false, reason: "not_allowed" };
}
