import {
  findCurrentDuty,
  findEpisode,
  findLastClosedEpisode,
  findOpenEpisode,
  findOutcome,
  findPlan,
  findProfile,
  insertDuty,
  insertEpisode,
  insertOutcome,
  insertPlan,
  listEpisodes,
  updateDuty,
  updateEpisode,
  updatePlan,
  updateProfile,
  type Database,
  type Tx,
  type Duty,
  type Episode,
  type Outcome,
  type Plan,
  type WriteContext,
} from "../db/repositories";
import {
  BARRIER_RULE_VERSION,
  suggestFor,
  type Barrier,
  type SuggestionId,
} from "./barriers";
import { and, eq } from "drizzle-orm";

import { reminder } from "../db/schema";
import { CUE_MAX, cueAtFor, tidySituation } from "./cue";
import { reminderTime, type QuietHours } from "./reminder";
import { remindersOn } from "./support";
import {
  transition,
  type EpisodeEvent,
  type EpisodeState,
  type OutcomeType,
} from "./episode";
import {
  validateAction,
  validateCategory,
  validateNeed,
  validateNextAction,
  validateNote,
  validateStartSignal,
  validateTitle,
  type Validated,
} from "./validation";

// Everything a screen can do to the user's data. Each action:
// - returns { ok: true, value } or { ok: false, error }, and only throws if the
//   database itself fails;
// - saves its records and their outbox rows together, or not at all;
// - can be repeated safely, so a double tap changes nothing.

export type Ctx = {
  db: Database;
  ownerId: string;
  now: () => Date;
  newId: () => string;
};

type Result<T, E extends string> = Validated<T, E>;

const fail = <E extends string>(error: E) => ({ ok: false, error }) as const;
const ok = <T>(value: T) => ({ ok: true, value }) as const;

/** Actions must be synchronous: an async callback would commit too early. */
function inTransaction<T>(ctx: Ctx, action: (w: WriteContext) => T): T {
  return ctx.db.transaction((tx) =>
    action({ tx, ownerId: ctx.ownerId, now: ctx.now(), newId: ctx.newId }),
  );
}

/** Finds an episode that belongs to this owner and is still open. */
function openEpisode(
  w: WriteContext,
  id: string,
): Result<Episode, "not_found" | "already_closed"> {
  const episode = findEpisode(w.tx, w.ownerId, id);
  if (!episode) return fail("not_found");
  if (episode.state === "CLOSED") return fail("already_closed");
  return ok(episode);
}

const beforeStart = (state: EpisodeState) =>
  state === "DRAFT" || state === "READY";

// Capture

export function captureDuty(
  ctx: Ctx,
  input: {
    title: string;
    category?: string;
    /** The duty the user agreed to replace. Needed when there already is one. */
    replacing?: string;
  },
): Result<
  Duty,
  | "title_blank"
  | "title_too_long"
  | "category_too_long"
  | "current_duty_exists"
  | "duty_changed"
> {
  const title = validateTitle(input.title);
  if (!title.ok) return fail(`title_${title.error}`);
  const category = validateCategory(input.category);
  if (!category.ok) return fail(`category_${category.error}`);

  return inTransaction(ctx, (w) => {
    const current = findCurrentDuty(w.tx, w.ownerId);
    // Naming the duty means a second tap can't replace the new one too.
    if (input.replacing !== undefined && current?.id !== input.replacing) {
      return fail("duty_changed");
    }
    if (current && input.replacing === undefined) {
      return fail("current_duty_exists");
    }
    if (current) archive(w, current);

    return ok(
      insertDuty(w, {
        title: title.value,
        category: category.value,
        status: "current",
        archivedAt: null,
      }),
    );
  });
}

function archive(w: WriteContext, duty: Duty) {
  const episode = findOpenEpisode(w.tx, duty);
  if (episode) {
    close(w, episode, { type: "deferred", note: null, nextAction: null });
  }
  updateDuty(w, duty, {
    status: "archived",
    archivedAt: w.now.toISOString(),
  });
}

// Barrier

/** Opens an episode for the current duty, or changes the one not yet started. */
export function chooseBarrier(
  ctx: Ctx,
  input: { dutyId: string; barrier: Barrier | null },
): Result<Episode, "not_found" | "not_allowed"> {
  return inTransaction(ctx, (w) => {
    const duty = findCurrentDuty(w.tx, w.ownerId);
    if (duty?.id !== input.dutyId) return fail("not_found");

    const open = findOpenEpisode(w.tx, duty);
    if (open && !beforeStart(open.state)) return fail("not_allowed");
    if (open && open.barrier === input.barrier) return ok(open);

    const last = findLastClosedEpisode(w.tx, w.ownerId, duty.id) ?? null;
    const choice = {
      barrier: input.barrier,
      suggestion: suggestFor(input.barrier, last)?.id ?? null,
      ruleVersion: BARRIER_RULE_VERSION,
    };
    if (open) return ok(updateEpisode(w, open, choice));

    return ok(
      insertEpisode(w, {
        ...choice,
        responsibilityId: duty.id,
        state: "DRAFT",
        openedAt: w.now.toISOString(),
        startedAt: null,
      }),
    );
  });
}

/** Goes back to the suggestion that a repeated barrier had replaced. */
export function dismissSuggestion(
  ctx: Ctx,
  input: { episodeId: string },
): Result<Episode, "not_found" | "already_closed" | "not_allowed"> {
  return inTransaction(ctx, (w) => {
    const found = openEpisode(w, input.episodeId);
    if (!found.ok) return found;
    const episode = found.value;
    if (!beforeStart(episode.state)) return fail("not_allowed");

    const last =
      findLastClosedEpisode(w.tx, w.ownerId, episode.responsibilityId) ?? null;
    const dismissTo = suggestFor(episode.barrier, last)?.dismissTo ?? null;
    if (dismissTo === null || dismissTo === episode.suggestion) {
      return ok(episode);
    }
    return ok(updateEpisode(w, episode, { suggestion: dismissTo }));
  });
}

/** The suggestion this episode shows, and whether it replaced the usual one. */
export function suggestionShown(
  ctx: Pick<Ctx, "db" | "ownerId">,
  input: { episodeId: string },
): { id: SuggestionId; canDismiss: boolean } | null {
  const episode = findEpisode(ctx.db, ctx.ownerId, input.episodeId);
  if (!episode?.suggestion) return null;
  const last =
    findLastClosedEpisode(ctx.db, ctx.ownerId, episode.responsibilityId) ??
    null;
  const dismissTo = suggestFor(episode.barrier, last)?.dismissTo ?? null;
  return {
    id: episode.suggestion,
    canDismiss: dismissTo !== null && dismissTo !== episode.suggestion,
  };
}

// Plan

type PlanInput = { episodeId: string; action: string; startSignal: string };
type PlanError =
  | "action_blank"
  | "action_too_long"
  | "start_signal_blank"
  | "start_signal_too_long"
  | "not_found"
  | "already_closed"
  | "not_allowed";

function checkPlan(input: PlanInput) {
  const action = validateAction(input.action);
  if (!action.ok) return fail(`action_${action.error}` as const);
  const startSignal = validateStartSignal(input.startSignal);
  if (!startSignal.ok)
    return fail(`start_signal_${startSignal.error}` as const);
  return ok({ actionText: action.value, startSignal: startSignal.value });
}

type PlanText = { actionText: string; startSignal: string };
type CueFields = { cueText: string | null; cueAt: string | null };

/**
 * Saves the plan of an episode not yet started, and makes it READY. A cue is
 * only changed when one is given, so Start now keeps a cue set earlier.
 */
function writePlan(
  w: WriteContext,
  episode: Episode,
  text: PlanText & Partial<CueFields>,
): { episode: Episode; plan: Plan } {
  const existing = findPlan(w.tx, episode);
  const moved =
    episode.state === "DRAFT"
      ? move(w, episode, { type: "PLAN_VALID" })
      : episode;

  if (!existing) {
    const plan = insertPlan(w, {
      cueText: null,
      cueAt: null,
      ...text,
      episodeId: episode.id,
      estimateMin: null,
    });
    return { episode: moved, plan };
  }
  const same = (Object.keys(text) as (keyof typeof text)[]).every(
    (key) => existing[key] === text[key],
  );
  return {
    episode: moved,
    plan: same ? existing : updatePlan(w, existing, text),
  };
}

export function savePlan(ctx: Ctx, input: PlanInput): Result<Plan, PlanError> {
  const text = checkPlan(input);
  if (!text.ok) return text;

  return inTransaction(ctx, (w) => {
    const found = openEpisode(w, input.episodeId);
    if (!found.ok) return found;
    // Once active, the user goes back through "Change plan" first.
    if (!beforeStart(found.value.state)) return fail("not_allowed");
    return ok(writePlan(w, found.value, text.value).plan);
  });
}

/**
 * First action's Start now: saves the plan and makes the episode ACTIVE, as one
 * saved change. Coming back before a confirmed start may change the words.
 */
export function startPlan(
  ctx: Ctx,
  input: PlanInput,
): Result<Episode, PlanError> {
  const text = checkPlan(input);
  if (!text.ok) return text;

  return inTransaction(ctx, (w) => {
    const found = openEpisode(w, input.episodeId);
    if (!found.ok) return found;
    let episode = found.value;
    if (episode.state === "STARTED") return fail("not_allowed");

    if (episode.state === "ACTIVE") {
      const plan = findPlan(w.tx, episode);
      const same =
        plan?.actionText === text.value.actionText &&
        plan?.startSignal === text.value.startSignal;
      if (same) return ok(episode);
      episode = move(w, episode, { type: "CHANGE_PLAN" });
    }
    episode = writePlan(w, episode, text.value).episode;
    return ok(move(w, episode, { type: "START_NOW" }));
  });
}

// Cue

type CueInput = PlanInput & {
  /** The "if" half: "After breakfast". Optional. */
  cueText: string;
  /** Local "YYYY-MM-DD", or null. */
  date: string | null;
  /** Local "HH:mm", or null. */
  time: string | null;
  /** The user switched a reminder on. It needs a time, outside quiet hours. */
  reminder?: boolean;
};
type CueError =
  | PlanError
  | "cue_empty"
  | "cue_too_long"
  | "cue_in_past"
  | "cue_invalid"
  | "reminder_needs_time"
  | "reminder_quiet_hours"
  | "reminder_off";

function checkCue(input: CueInput, now: Date): Result<CueFields, CueError> {
  const situation = tidySituation(input.cueText);
  if ([...situation].length > CUE_MAX) return fail("cue_too_long");
  const at = cueAtFor(input.date, input.time, now);
  if (!at.ok)
    return fail(at.error === "in_past" ? "cue_in_past" : "cue_invalid");
  if (situation === "" && at.value === null) return fail("cue_empty");
  return ok({ cueText: situation === "" ? null : situation, cueAt: at.value });
}

/**
 * "Use this cue": saves the step and its cue together, as one saved change,
 * and leaves the attempt READY for Start now later. An attempt made active
 * but not yet started can still take a cue instead.
 */
export function chooseCue(ctx: Ctx, input: CueInput): Result<Plan, CueError> {
  const text = checkPlan(input);
  if (!text.ok) return text;

  return inTransaction(ctx, (w) => {
    const cue = checkCue(input, w.now);
    if (!cue.ok) return cue;
    if (input.reminder) {
      // Only Guided has reminders (RS11).
      if (!remindersOn(ctx)) return fail("reminder_off");
      const at = reminderTime(cue.value.cueAt, w.now, quietHoursOf(w.tx));
      if (!at.ok)
        return fail(
          at.error === "in_past" ? "cue_in_past" : `reminder_${at.error}`,
        );
    }
    const found = openEpisode(w, input.episodeId);
    if (!found.ok) return found;
    let episode = found.value;
    if (episode.state === "STARTED") return fail("not_allowed");
    if (episode.state === "ACTIVE")
      episode = move(w, episode, { type: "CHANGE_PLAN" });
    // The old reminder goes with the old cue. A new one is kept only once the
    // phone has scheduled it (keepReminder); the sync then cancels the old one.
    w.tx.delete(reminder).where(eq(reminder.episodeId, episode.id)).run();
    return ok(writePlan(w, episode, { ...text.value, ...cue.value }).plan);
  });
}

/** The saved plan of one of this owner's episodes, if it has one. */
export function planFor(
  ctx: Pick<Ctx, "db" | "ownerId">,
  input: { episodeId: string },
): Plan | null {
  const episode = findEpisode(ctx.db, ctx.ownerId, input.episodeId);
  return episode ? (findPlan(ctx.db, episode) ?? null) : null;
}

// Start

type MoveError = "not_found" | "already_closed" | "not_allowed";

/** Makes a move the caller has already checked is allowed. */
function move(
  w: WriteContext,
  episode: Episode,
  event: EpisodeEvent,
  changes: { startedAt?: string } = {},
): Episode {
  const next = transition(episode.state, event);
  if (!next.ok) throw new Error(`${episode.state} cannot ${event.type}`);
  return updateEpisode(w, episode, { ...changes, state: next.state });
}

/** Makes one move. Being there already counts as done. */
function moveTo(
  ctx: Ctx,
  episodeId: string,
  target: EpisodeState,
  event: EpisodeEvent,
): Result<Episode, MoveError> {
  return inTransaction(ctx, (w) => {
    const found = openEpisode(w, episodeId);
    if (!found.ok) return found;
    const episode = found.value;
    if (episode.state === target) return ok(episode);
    if (!transition(episode.state, event).ok) return fail("not_allowed");

    const startedAt =
      target === "STARTED" ? { startedAt: w.now.toISOString() } : {};
    return ok(move(w, episode, event, startedAt));
  });
}

export const startNow = (ctx: Ctx, input: { episodeId: string }) =>
  moveTo(ctx, input.episodeId, "ACTIVE", { type: "START_NOW" });

export const changePlan = (ctx: Ctx, input: { episodeId: string }) =>
  moveTo(ctx, input.episodeId, "READY", { type: "CHANGE_PLAN" });

/** "I've started". The only thing, with recordOutcome, that sets startedAt. */
export const confirmStart = (ctx: Ctx, input: { episodeId: string }) =>
  moveTo(ctx, input.episodeId, "STARTED", { type: "CONFIRM_START" });

// Outcome

type OutcomeFields = Pick<Outcome, "type" | "note" | "nextAction">;

function close(
  w: WriteContext,
  episode: Episode,
  fields: OutcomeFields,
  changes: { startedAt?: string } = {},
): Outcome {
  const promptSource = promptSourceOf(w, episode);
  move(w, episode, { type: "CLOSE", outcome: fields.type }, changes);
  return insertOutcome(w, {
    ...fields,
    promptSource,
    episodeId: episode.id,
    recordedAt: w.now.toISOString(),
  });
}

export function recordOutcome(
  ctx: Ctx,
  input: {
    episodeId: string;
    type: OutcomeType;
    note?: string;
    nextAction?: string;
    /** The user agreed, in this same step, that they did start. */
    confirmStart?: boolean;
  },
): Result<
  Outcome,
  | "note_too_long"
  | "next_action_too_long"
  | "not_found"
  | "already_closed"
  | "start_not_confirmed"
  | "not_allowed"
> {
  const note = validateNote(input.note);
  if (!note.ok) return fail(`note_${note.error}`);
  const nextAction = validateNextAction(input.nextAction);
  if (!nextAction.ok) return fail(`next_action_${nextAction.error}`);

  const fields: OutcomeFields = {
    type: input.type,
    note: note.value,
    nextAction: nextAction.value,
  };

  return inTransaction(ctx, (w) => {
    const episode = findEpisode(w.tx, w.ownerId, input.episodeId);
    if (!episode) return fail("not_found");

    const saved = findOutcome(w.tx, episode);
    if (saved) {
      // The same answer again is a double tap. A different one must not be
      // dropped quietly.
      const same =
        saved.type === fields.type &&
        saved.note === fields.note &&
        saved.nextAction === fields.nextAction;
      return same ? ok(saved) : fail("already_closed");
    }

    const closeEvent = { type: "CLOSE", outcome: fields.type } as const;
    const direct = transition(episode.state, closeEvent);
    if (direct.ok) return ok(close(w, episode, fields));
    if (direct.reason !== "start_not_confirmed" || !input.confirmStart) {
      return fail(direct.reason);
    }

    // Confirm the start and close, as one saved change.
    const start = transition(episode.state, { type: "CONFIRM_START" });
    if (!start.ok) return fail(start.reason);
    return ok(
      close(w, { ...episode, state: start.state }, fields, {
        startedAt: w.now.toISOString(),
      }),
    );
  });
}

/** "Missing something": closes as blocked, keeping what the user needs. */
export function markBlocked(
  ctx: Ctx,
  input: { episodeId: string; need: string },
):
  | ReturnType<typeof recordOutcome>
  | Result<never, "need_blank" | "need_too_long"> {
  const need = validateNeed(input.need);
  if (!need.ok) return fail(`need_${need.error}`);
  return recordOutcome(ctx, {
    episodeId: input.episodeId,
    type: "blocked",
    note: need.value,
  });
}

// Last action

export type LastAction = {
  text: string;
  /** Written on Outcome as the next step, or the step of an attempt. */
  kind: "next_action" | "step";
  /** How that attempt ended, if it has. */
  outcome: OutcomeType | null;
  episodeId: string;
};

/**
 * What Now shows under "Last action": the newest attempt's next action if one
 * was written, otherwise its step. Attempts with no step yet are passed over.
 */
export function lastAction(
  ctx: { db: Tx | Database; ownerId: string },
  input: { dutyId: string },
): LastAction | null {
  for (const episode of listEpisodes(ctx.db, ctx.ownerId, input.dutyId)) {
    const ended = findOutcome(ctx.db, episode);
    if (ended?.nextAction) {
      return {
        text: ended.nextAction,
        kind: "next_action",
        outcome: ended.type,
        episodeId: episode.id,
      };
    }
    const plan = findPlan(ctx.db, episode);
    if (plan) {
      return {
        text: plan.actionText,
        kind: "step",
        outcome: ended?.type ?? null,
        episodeId: episode.id,
      };
    }
  }
  return null;
}

/**
 * RS-F11, Now's Start now on an existing step: a new attempt with the same
 * step and start signal, straight to ACTIVE, skipping the barrier. Only for a
 * closed step that wasn't finished; a next action has no start signal yet.
 */
export function startDirect(
  ctx: Ctx,
  input: { dutyId: string },
): Result<Episode, "not_found" | "not_allowed" | "nothing_to_start"> {
  return inTransaction(ctx, (w) => {
    const duty = findCurrentDuty(w.tx, w.ownerId);
    if (duty?.id !== input.dutyId) return fail("not_found");
    if (findOpenEpisode(w.tx, duty)) return fail("not_allowed");

    const last = lastAction({ db: w.tx, ownerId: w.ownerId }, input);
    if (!last || last.kind !== "step" || last.outcome === "finished") {
      return fail("nothing_to_start");
    }
    const from = findEpisode(w.tx, w.ownerId, last.episodeId);
    const plan = from && findPlan(w.tx, from);
    if (!plan) return fail("nothing_to_start");

    const draft = insertEpisode(w, {
      responsibilityId: duty.id,
      barrier: null,
      suggestion: null,
      ruleVersion: BARRIER_RULE_VERSION,
      state: "DRAFT",
      openedAt: w.now.toISOString(),
      startedAt: null,
    });
    const ready = writePlan(w, draft, {
      actionText: plan.actionText,
      startSignal: plan.startSignal,
    }).episode;
    return ok(move(w, ready, { type: "START_NOW" }));
  });
}

// Reminders

function quietHoursOf(tx: Tx | Database): QuietHours {
  return findProfile(tx)?.quietHours ?? null;
}

/** When a saved cue's reminder should go off, checked again just before scheduling. */
export function reminderAt(ctx: Ctx, cueAt: string | null) {
  return reminderTime(cueAt, ctx.now(), quietHoursOf(ctx.db));
}

/**
 * Where this attempt's start came from: a reminder the user tapped, a cue
 * they set, or neither. Worked out here so no screen can get it wrong.
 */
function promptSourceOf(
  w: WriteContext,
  episode: Episode,
): Outcome["promptSource"] {
  const kept = w.tx
    .select()
    .from(reminder)
    .where(eq(reminder.episodeId, episode.id))
    .get();
  if (kept?.tappedAt) return "reminder";
  const plan = findPlan(w.tx, episode);
  return plan?.cueText || plan?.cueAt ? "cue" : "none";
}

/** Whether a reminder is kept for this attempt, so the switch shows on. */
export function hasReminder(ctx: Ctx, input: { episodeId: string }): boolean {
  const kept = ctx.db
    .select()
    .from(reminder)
    .where(
      and(
        eq(reminder.episodeId, input.episodeId),
        eq(reminder.ownerId, ctx.ownerId),
      ),
    )
    .get();
  return kept !== undefined;
}

/** Remembers the reminder the phone scheduled for a waiting attempt. One per attempt. */
export function keepReminder(
  ctx: Ctx,
  input: { episodeId: string; notificationId: string; fireAt: Date },
): Result<true, "not_found" | "already_closed" | "not_allowed"> {
  return inTransaction(ctx, (w) => {
    const found = openEpisode(w, input.episodeId);
    if (!found.ok) return found;
    if (found.value.state !== "READY") return fail("not_allowed");
    if (!remindersOn(ctx)) return fail("not_allowed");
    const row = {
      episodeId: input.episodeId,
      ownerId: w.ownerId,
      notificationId: input.notificationId,
      fireAt: input.fireAt.toISOString(),
      tappedAt: null,
    };
    w.tx
      .insert(reminder)
      .values(row)
      .onConflictDoUpdate({ target: reminder.episodeId, set: row })
      .run();
    return ok(true);
  });
}

/** The user opened the app from this attempt's reminder. */
export function reminderTapped(
  ctx: Ctx,
  input: { episodeId: string },
): Result<true, "not_found" | "already_closed"> {
  return inTransaction(ctx, (w) => {
    const found = openEpisode(w, input.episodeId);
    if (!found.ok) return found;
    const mine = and(
      eq(reminder.episodeId, input.episodeId),
      eq(reminder.ownerId, w.ownerId),
    );
    const kept = w.tx.select().from(reminder).where(mine).get();
    if (!kept) return fail("not_found");
    if (!kept.tappedAt) {
      w.tx
        .update(reminder)
        .set({ tappedAt: w.now.toISOString() })
        .where(mine)
        .run();
    }
    return ok(true);
  });
}

/**
 * Of the reminders the phone has scheduled, the ids it should cancel: any not
 * kept for an attempt of this owner that is still waiting (READY). This one
 * check covers closing, switching duty, starting and leftovers from a crash.
 */
export function remindersToCancel(
  ctx: Ctx,
  scheduled: readonly {
    id: string;
    episodeId: string | null;
    kind?: "return" | "test";
  }[],
): string[] {
  return scheduled
    .filter(({ id, episodeId, kind }) => {
      // The return message and a test reminder belong to no attempt; they
      // look after themselves.
      if (kind === "return" || kind === "test") return false;
      if (!episodeId) return true;
      const kept = ctx.db
        .select()
        .from(reminder)
        .where(
          and(
            eq(reminder.episodeId, episodeId),
            eq(reminder.ownerId, ctx.ownerId),
          ),
        )
        .get();
      if (kept?.notificationId !== id) return true;
      const episode = findEpisode(ctx.db, ctx.ownerId, episodeId);
      return episode?.state !== "READY";
    })
    .map(({ id }) => id);
}

// Missed cues and coming back (RS09)

/**
 * "Remove the time" on a missed cue: the time and its reminder go, the cue's
 * words and the step stay. Nothing new is ever scheduled in its place.
 */
export function removeCueTime(
  ctx: Ctx,
  input: { episodeId: string },
): Result<Plan, "not_found" | "already_closed" | "not_allowed"> {
  return inTransaction(ctx, (w) => {
    const found = openEpisode(w, input.episodeId);
    if (!found.ok) return found;
    if (!beforeStart(found.value.state)) return fail("not_allowed");
    const plan = findPlan(w.tx, found.value);
    if (!plan) return fail("not_found");
    w.tx.delete(reminder).where(eq(reminder.episodeId, found.value.id)).run();
    return ok(
      plan.cueAt === null ? plan : updatePlan(w, plan, { cueAt: null }),
    );
  });
}

/** Whether the user opted in to one gentle message after a quiet week. */
export function returnMessageWanted(ctx: Pick<Ctx, "db" | "ownerId">): boolean {
  const profile = findProfile(ctx.db);
  // Below Guided there are no prompts; the choice is kept for coming back.
  return (
    profile?.ownerId === ctx.ownerId &&
    profile.returnMessage &&
    profile.level === "guided"
  );
}

export function setReturnMessage(
  ctx: Ctx,
  input: { on: boolean },
): Result<true, "not_found"> {
  return inTransaction(ctx, (w) => {
    const profile = findProfile(w.tx);
    if (profile?.ownerId !== w.ownerId) return fail("not_found");
    if (profile.returnMessage !== input.on) {
      updateProfile(w, profile, { returnMessage: input.on });
    }
    return ok(true);
  });
}

/** Quiet hours, for anything the phone schedules on its own. */
export function quietHours(ctx: Pick<Ctx, "db">): QuietHours {
  return quietHoursOf(ctx.db);
}
