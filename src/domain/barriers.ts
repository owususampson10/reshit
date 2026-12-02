/** Bump when the rules below change. Each episode stores the version it used. */
export const BARRIER_RULE_VERSION = 1;

/** In the order the design shows them. */
export const BARRIERS = [
  "unclear",
  "too_large",
  "unpleasant",
  "fear",
  "distracted",
  "missing_resource",
  "need_rest",
  "other",
] as const;
export type Barrier = (typeof BARRIERS)[number];

// Usual suggestion first, then what to offer when the same barrier comes back.
// These are ids only; the wording lives in src/strings/en.ts.
const RULES = {
  unclear: ["visible_output", "one_question"],
  too_large: ["small_reversible_step", "shrink_again"],
  fear: ["low_stakes_draft", "ask_for_help"],
  unpleasant: ["short_timed_start", "choose_cue"],
  distracted: ["remove_one_distraction", "short_focus_start"],
  missing_resource: ["request_resource", "mark_blocked"],
  need_rest: ["pause", "reduce_to_essential"],
  other: ["own_action", "smaller_own_action"],
} as const satisfies Record<Barrier, readonly [string, string]>;

export type SuggestionId = (typeof RULES)[Barrier][number];

export const SUGGESTION_IDS = Object.values(RULES).flat() as [
  SuggestionId,
  ...SuggestionId[],
];

export type Suggestion = {
  id: SuggestionId;
  ruleVersion: number;
  /** True when the same barrier was picked last time, so this one is different. */
  isRepeat: boolean;
  /** What to go back to if the user dismisses the change. Null if no repeat. */
  dismissTo: SuggestionId | null;
};

export type LastEpisode = {
  barrier: Barrier | null;
  /** Null when it wasn't recorded. */
  suggestion: SuggestionId | null;
};

/** A null barrier means the user skipped the question, so nothing is suggested. */
export function suggestFor(
  barrier: Barrier | null,
  last: LastEpisode | null,
): Suggestion | null {
  if (barrier === null) return null;

  const [usual, alternative] = RULES[barrier];
  const repeated = last?.barrier === barrier;
  if (!repeated) {
    return {
      id: usual,
      ruleVersion: BARRIER_RULE_VERSION,
      isRepeat: false,
      dismissTo: null,
    };
  }

  const usedAlternative = last.suggestion === alternative;
  return {
    id: usedAlternative ? usual : alternative,
    ruleVersion: BARRIER_RULE_VERSION,
    isRepeat: true,
    dismissTo: usedAlternative ? alternative : usual,
  };
}
