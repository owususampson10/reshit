import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";

import type { Database } from "../db/repositories";
import {
  actionPlan,
  consent,
  draft,
  outbox,
  outcome,
  reminder,
  rescueEpisode,
  responsibility,
  supportPref,
} from "../db/schema";

import type { Ctx } from "./usecases";

// Privacy: what is kept, a copy for the user, and deleting all of it.

/** Bump when the shape below changes, so a reader knows which one it has. */
export const EXPORT_FORMAT = 1;

/**
 * Everything the user saved, in plain names. Times are UTC unless the name
 * says local. Left out on purpose: the outbox (copies for a later sync),
 * the phone's reminder ids, and half-typed drafts.
 */
export type ExportData = ReturnType<typeof exportData>;

export function exportData(ctx: Pick<Ctx, "db" | "ownerId" | "now">) {
  const { db, ownerId } = ctx;
  /** This guest's rows only: the removed test screen left rows under other owners. */
  const live = (t: { ownerId: AnySQLiteColumn; deletedAt: AnySQLiteColumn }) =>
    and(eq(t.ownerId, ownerId), isNull(t.deletedAt));

  const tasks = db
    .select()
    .from(responsibility)
    .where(live(responsibility))
    .orderBy(asc(responsibility.createdAt), sql`rowid`)
    .all();
  const episodes = db
    .select()
    .from(rescueEpisode)
    .where(live(rescueEpisode))
    .orderBy(asc(rescueEpisode.openedAt), sql`rowid`)
    .all();
  const plans = new Map(
    db.select().from(actionPlan).where(live(actionPlan)).all()
      .map((p) => [p.episodeId, p]),
  );
  const outcomes = new Map(
    db.select().from(outcome).where(live(outcome)).all()
      .map((o) => [o.episodeId, o]),
  );
  const profile = db
    .select()
    .from(supportPref)
    .where(live(supportPref))
    .get();
  const consents = db
    .select()
    .from(consent)
    .where(live(consent))
    .orderBy(asc(consent.createdAt), sql`rowid`)
    .all();

  return {
    app: "Reshit" as const,
    format: EXPORT_FORMAT,
    exportedAt: ctx.now().toISOString(),
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      status: t.status,
      createdAt: t.createdAt,
      archivedAt: t.archivedAt,
    })),
    attempts: episodes.map((e) => {
      const plan = plans.get(e.id);
      const result = outcomes.get(e.id);
      return {
        id: e.id,
        taskId: e.responsibilityId,
        barrier: e.barrier,
        suggestion: e.suggestion,
        state: e.state,
        openedAt: e.openedAt,
        startedAt: e.startedAt,
        step: plan
          ? {
              action: plan.actionText,
              startSignal: plan.startSignal,
              cue: plan.cueText,
              cueAtLocal: plan.cueAt,
              estimateMin: plan.estimateMin,
            }
          : null,
        outcome: result
          ? {
              type: result.type,
              note: result.note,
              nextAction: result.nextAction,
              promptedBy: result.promptSource,
              recordedAt: result.recordedAt,
            }
          : null,
      };
    }),
    settings: profile
      ? {
          supportLevel: profile.level,
          supportOrigin: profile.supportOrigin,
          levelSetAt: profile.levelSetAt,
          quietHours: profile.quietHours,
          reminders: profile.reminders,
          returnMessage: profile.returnMessage,
        }
      : null,
    consent: consents.map((c) => ({
      scope: c.scope,
      version: c.version,
      grantedAt: c.grantedAt,
      withdrawnAt: c.withdrawnAt,
    })),
  };
}

/**
 * Wipes every row of every table, for every owner (old test rows too), in
 * one go: all of it, or none of it if anything fails. Rows are removed, not
 * marked deleted, and no delete is queued for sync: there is no account to
 * tell. The database's own version record stays, so it opens normally.
 * Child rows go first, because the links between tables are enforced.
 */
export function deleteAllData(db: Database): void {
  db.transaction((tx) => {
    for (const table of [
      reminder,
      outcome,
      actionPlan,
      rescueEpisode,
      responsibility,
      supportPref,
      consent,
      outbox,
      draft,
    ]) {
      tx.delete(table).run();
    }
  });
  // Deleted rows can linger in the file's free space until it is rebuilt.
  // VACUUM can't run inside a transaction. If it fails, the data is still
  // gone from every table, so this is only best effort.
  // The side file of recent changes (the WAL) can hold copies too, so it is
  // folded into the main file and emptied.
  try {
    db.run(sql`VACUUM`);
    db.run(sql`PRAGMA wal_checkpoint(TRUNCATE)`);
  } catch (cause) {
    if (typeof __DEV__ !== "undefined" && __DEV__)
      console.error("Couldn't compact the database", cause);
  }
}

/** Whether the user agreed to this, and hasn't taken it back. Off by default. */
export function consentGiven(
  ctx: Pick<Ctx, "db" | "ownerId">,
  scope: "analytics" | "sync",
): boolean {
  const granted = ctx.db
    .select({ id: consent.id })
    .from(consent)
    .where(
      and(
        eq(consent.ownerId, ctx.ownerId),
        eq(consent.scope, scope),
        isNull(consent.deletedAt),
        isNull(consent.withdrawnAt),
        sql`${consent.grantedAt} IS NOT NULL`,
      ),
    )
    .get();
  return granted !== undefined;
}
