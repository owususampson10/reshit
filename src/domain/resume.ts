import {
  findCurrentDuty,
  findLastClosedEpisode,
  findOpenEpisode,
  findOutcome,
  findPlan,
  type Database,
  type Duty,
} from "../db/repositories";
import { eq } from "drizzle-orm";

import { reminder } from "../db/schema";
import { cueDate } from "./cue";
import { inQuietHours, type QuietHours } from "./reminder";
import { lastAction } from "./usecases";

// RS09: coming back without guilt. After an interruption or a long time away,
// Now shows one next action and nothing to catch up on.

const DAY_MS = 24 * 60 * 60 * 1000;
/** A week with nothing saved counts as being away. */
export const AWAY_MS = 7 * DAY_MS;

export type ReturnView =
  | { kind: "now" }
  | {
      kind: "resume";
      /** Why Resume shows. The first that fits wins, in this order. */
      reason: "interrupted" | "missed_cue" | "away";
      nextAction: string;
      /** The waiting attempt whose cue time has passed: offer a new time or none. */
      missedCue: { episodeId: string } | null;
    };

const NOW: ReturnView = { kind: "now" };

/**
 * A reminder goes off at the cue time, so the user often opens the app just
 * after it. Only once this much longer has passed is the cue called missed.
 */
export const MISSED_GRACE_MS = 60 * 60 * 1000;

/** Whether a cue's time has been reached, so it can't be set again as it is. */
export function cuePassed(cueAt: string | null, now: Date): boolean {
  const at = cueAt ? cueDate(cueAt) : null;
  return at?.time === true && now.getTime() >= at.day.getTime();
}

/**
 * Whether a cue's moment has gone: a time, once the grace after it is over;
 * a day with no time, once that whole day is over.
 */
export function cueMissed(cueAt: string | null, now: Date): boolean {
  const at = cueAt ? cueDate(cueAt) : null;
  if (!at) return false;
  const end = at.time
    ? at.day.getTime() + MISSED_GRACE_MS
    : new Date(
        at.day.getFullYear(),
        at.day.getMonth(),
        at.day.getDate() + 1,
      ).getTime();
  return now.getTime() >= end;
}

function reminderWasTapped(db: Database, episodeId: string): boolean {
  const kept = db
    .select()
    .from(reminder)
    .where(eq(reminder.episodeId, episodeId))
    .get();
  return Boolean(kept?.tappedAt);
}

/** When the last thing for this duty was saved. Only the newest attempt can be newer than the duty. */
function lastSaved(db: Database, duty: Duty): number {
  const episode =
    findOpenEpisode(db, duty) ??
    findLastClosedEpisode(db, duty.ownerId, duty.id);
  const times = [duty.updatedAt];
  if (episode) {
    times.push(episode.updatedAt);
    const plan = findPlan(db, episode);
    const ended = findOutcome(db, episode);
    if (plan) times.push(plan.updatedAt);
    if (ended) times.push(ended.updatedAt);
  }
  return Math.max(...times.map((t) => Date.parse(t)));
}

/** What Now should show for the current duty: itself, or Resume. */
export function returnView(
  ctx: { db: Database; ownerId: string; now: () => Date },
  input: { dutyId: string },
): ReturnView {
  const duty = findCurrentDuty(ctx.db, ctx.ownerId);
  if (duty?.id !== input.dutyId) return NOW;
  const now = ctx.now();

  const open = findOpenEpisode(ctx.db, duty);
  const plan = open ? findPlan(ctx.db, open) : undefined;
  if (plan && (open?.state === "ACTIVE" || open?.state === "STARTED")) {
    return {
      kind: "resume",
      reason: "interrupted",
      nextAction: plan.actionText,
      missedCue: null,
    };
  }
  // A tapped reminder means the user came when planned: never "missed".
  if (
    plan &&
    open?.state === "READY" &&
    cueMissed(plan.cueAt, now) &&
    !reminderWasTapped(ctx.db, open.id)
  ) {
    return {
      kind: "resume",
      reason: "missed_cue",
      nextAction: plan.actionText,
      missedCue: { episodeId: open.id },
    };
  }
  if (now.getTime() - lastSaved(ctx.db, duty) >= AWAY_MS) {
    const last = lastAction(ctx, { dutyId: duty.id });
    if (last)
      return {
        kind: "resume",
        reason: "away",
        nextAction: last.text,
        missedCue: null,
      };
  }
  return NOW;
}

/**
 * When the one return message goes off: a week after the app was last opened.
 * The app picks this time itself, so quiet hours move it to when they end.
 */
export function returnMessageAt(from: Date, quiet: QuietHours): Date {
  const at = new Date(
    from.getFullYear(),
    from.getMonth(),
    from.getDate() + 7,
    from.getHours(),
    from.getMinutes(),
  );
  if (!quiet || !inQuietHours(at, quiet)) return at;
  const [h, m] = quiet.end.split(":").map(Number);
  const end = new Date(at.getFullYear(), at.getMonth(), at.getDate(), h, m);
  if (end.getTime() <= at.getTime()) end.setDate(end.getDate() + 1);
  return end;
}
