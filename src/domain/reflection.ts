import { and, eq, gte, isNotNull, isNull, lte } from "drizzle-orm";

import type { Database } from "../db/repositories";
import { outcome, reminder, rescueEpisode } from "../db/schema";
import { localDay } from "./cue";

// RS10: the last seven local days, counted from what was really saved. Only
// counts, never scores, streaks or comparisons.

export type WeekSummary = {
  /** Seven local days ("YYYY-MM-DD"), oldest first, today last. */
  days: { day: string; starts: number }[];
  /** Confirmed starts ("I've started", or confirmed on Outcome). */
  starts: number;
  /** Steps recorded as finished. */
  finished: number;
  /** Confirmed starts that didn't come from a tapped reminder (a cue counts). */
  withoutReminder: number;
  /** Confirmed starts with no outcome recorded yet. */
  noOutcome: number;
};

export function weekSummary(ctx: {
  db: Database;
  ownerId: string;
  now: () => Date;
}): WeekSummary {
  const now = ctx.now();
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const from = first.toISOString();
  const to = now.toISOString();

  const days = Array.from({ length: 7 }, (_, i) => ({
    day: localDay(
      new Date(first.getFullYear(), first.getMonth(), first.getDate() + i),
    ),
    starts: 0,
  }));
  const byDay = new Map(days.map((d) => [d.day, d]));

  // One query for every start in the window, with how it ended, if it has.
  const starts = ctx.db
    .select({
      startedAt: rescueEpisode.startedAt,
      outcomeId: outcome.id,
      promptSource: outcome.promptSource,
      tappedAt: reminder.tappedAt,
    })
    .from(rescueEpisode)
    .leftJoin(outcome, eq(outcome.episodeId, rescueEpisode.id))
    .leftJoin(reminder, eq(reminder.episodeId, rescueEpisode.id))
    .where(
      and(
        eq(rescueEpisode.ownerId, ctx.ownerId),
        isNull(rescueEpisode.deletedAt),
        isNotNull(rescueEpisode.startedAt),
        gte(rescueEpisode.startedAt, from),
        lte(rescueEpisode.startedAt, to),
      ),
    )
    .all();

  let withoutReminder = 0;
  let noOutcome = 0;
  for (const start of starts) {
    const bucket = byDay.get(localDay(new Date(start.startedAt!)));
    if (bucket) bucket.starts += 1;
    // Closed: the outcome knows. Still open: a tapped reminder tells.
    const fromReminder = start.outcomeId
      ? start.promptSource === "reminder"
      : Boolean(start.tappedAt);
    if (!fromReminder) withoutReminder += 1;
    if (!start.outcomeId) noOutcome += 1;
  }

  const finished = ctx.db
    .select({ id: outcome.id })
    .from(outcome)
    .innerJoin(rescueEpisode, eq(rescueEpisode.id, outcome.episodeId))
    .where(
      and(
        eq(outcome.ownerId, ctx.ownerId),
        eq(outcome.type, "finished"),
        isNull(outcome.deletedAt),
        isNull(rescueEpisode.deletedAt),
        gte(outcome.recordedAt, from),
        lte(outcome.recordedAt, to),
      ),
    )
    .all().length;

  return { days, starts: starts.length, finished, withoutReminder, noOutcome };
}
