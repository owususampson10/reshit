import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite/driver";

import * as schema from "./schema";
import {
  actionPlan,
  outbox,
  outcome,
  rescueEpisode,
  responsibility,
  supportPref,
} from "./schema";

export type Database = ExpoSQLiteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** What every write needs. The clock and ids are passed in so tests control them. */
export type WriteContext = {
  tx: Tx;
  ownerId: string;
  now: Date;
  newId: () => string;
};

export type Duty = typeof responsibility.$inferSelect;
export type Episode = typeof rescueEpisode.$inferSelect;
export type Plan = typeof actionPlan.$inferSelect;
export type Outcome = typeof outcome.$inferSelect;
export type SupportPref = typeof supportPref.$inferSelect;

/** Filled in here, so callers can't set them. */
type Managed =
  | "id"
  | "ownerId"
  | "createdAt"
  | "updatedAt"
  | "revision"
  | "deletedAt";
type Fields<T> = Omit<T, Managed>;

function newRecord(w: WriteContext) {
  const now = w.now.toISOString();
  return {
    id: w.newId(),
    ownerId: w.ownerId,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    deletedAt: null,
  };
}

const nextRevision = (w: WriteContext, current: { revision: number }) => ({
  updatedAt: w.now.toISOString(),
  revision: current.revision + 1,
});

type Saved = { id: string; revision: number };

/**
 * Queues a saved record for later sync. Runs in the same transaction as the
 * save. Only the newest unsent copy of a record is kept, so old versions of
 * private text don't pile up on the phone. That copy keeps the oldest unsent
 * base revision: the last one the cloud could have seen.
 */
function queue<T extends Saved>(
  w: WriteContext,
  entity:
    | "responsibility"
    | "rescue_episode"
    | "action_plan"
    | "outcome"
    | "support_pref",
  record: T,
): T {
  const unsent = and(
    eq(outbox.entity, entity),
    eq(outbox.recordId, record.id),
    isNull(outbox.sentAt),
  );
  const older = w.tx
    .select({ base: sql<number | null>`min(${outbox.baseRevision})` })
    .from(outbox)
    .where(unsent)
    .get();
  w.tx.delete(outbox).where(unsent).run();
  w.tx
    .insert(outbox)
    .values({
      mutationId: w.newId(),
      entity,
      recordId: record.id,
      baseRevision: older?.base ?? record.revision - 1,
      payload: record,
      createdAt: w.now.toISOString(),
      sentAt: null,
    })
    .run();
  return record;
}

// Profile. One guest per phone: the support settings record is the profile.

export function findProfile(tx: Tx | Database): SupportPref | undefined {
  return tx
    .select()
    .from(supportPref)
    .where(isNull(supportPref.deletedAt))
    .orderBy(supportPref.createdAt)
    .limit(1)
    .get();
}

export function insertProfile(
  w: WriteContext,
  fields: Fields<SupportPref>,
): SupportPref {
  const record: SupportPref = { ...newRecord(w), ...fields };
  w.tx.insert(supportPref).values(record).run();
  return queue(w, "support_pref", record);
}

export function updateProfile(
  w: WriteContext,
  current: SupportPref,
  changes: Partial<Fields<SupportPref>>,
): SupportPref {
  const record: SupportPref = { ...current, ...changes, ...nextRevision(w, current) };
  w.tx.update(supportPref).set(record).where(eq(supportPref.id, record.id)).run();
  return queue(w, "support_pref", record);
}

// Duties

export function findCurrentDuty(
  tx: Tx | Database,
  ownerId: string,
): Duty | undefined {
  return tx
    .select()
    .from(responsibility)
    .where(
      and(
        eq(responsibility.ownerId, ownerId),
        eq(responsibility.status, "current"),
        isNull(responsibility.deletedAt),
      ),
    )
    .get();
}

/** True once the owner has ever added a task, finished or not. */
export function hasAnyDuty(tx: Tx | Database, ownerId: string): boolean {
  return (
    tx
      .select({ id: responsibility.id })
      .from(responsibility)
      .where(eq(responsibility.ownerId, ownerId))
      .limit(1)
      .get() !== undefined
  );
}

export function insertDuty(w: WriteContext, fields: Fields<Duty>): Duty {
  const record: Duty = { ...newRecord(w), ...fields };
  w.tx.insert(responsibility).values(record).run();
  return queue(w, "responsibility", record);
}

export function updateDuty(
  w: WriteContext,
  current: Duty,
  changes: Partial<Fields<Duty>>,
): Duty {
  const record: Duty = { ...current, ...changes, ...nextRevision(w, current) };
  w.tx
    .update(responsibility)
    .set(record)
    .where(eq(responsibility.id, record.id))
    .run();
  return queue(w, "responsibility", record);
}

// Episodes

export function findEpisode(
  tx: Tx | Database,
  ownerId: string,
  id: string,
): Episode | undefined {
  return tx
    .select()
    .from(rescueEpisode)
    .where(
      and(
        eq(rescueEpisode.id, id),
        eq(rescueEpisode.ownerId, ownerId),
        isNull(rescueEpisode.deletedAt),
      ),
    )
    .get();
}

export function findOpenEpisode(tx: Tx | Database, duty: Duty): Episode | undefined {
  return tx
    .select()
    .from(rescueEpisode)
    .where(
      and(
        eq(rescueEpisode.responsibilityId, duty.id),
        eq(rescueEpisode.ownerId, duty.ownerId),
        ne(rescueEpisode.state, "CLOSED"),
        isNull(rescueEpisode.deletedAt),
      ),
    )
    .get();
}

export function findLastClosedEpisode(
  tx: Tx | Database,
  ownerId: string,
  dutyId: string,
): Episode | undefined {
  return (
    tx
      .select()
      .from(rescueEpisode)
      .where(
        and(
          eq(rescueEpisode.responsibilityId, dutyId),
          eq(rescueEpisode.ownerId, ownerId),
          eq(rescueEpisode.state, "CLOSED"),
          isNull(rescueEpisode.deletedAt),
        ),
      )
      // rowid breaks ties.
      .orderBy(desc(rescueEpisode.openedAt), desc(sql`rowid`))
      .limit(1)
      .get()
  );
}

/** All of a duty's attempts, newest first. */
export function listEpisodes(
  tx: Tx | Database,
  ownerId: string,
  dutyId: string,
): Episode[] {
  return tx
    .select()
    .from(rescueEpisode)
    .where(
      and(
        eq(rescueEpisode.responsibilityId, dutyId),
        eq(rescueEpisode.ownerId, ownerId),
        isNull(rescueEpisode.deletedAt),
      ),
    )
    // rowid breaks ties.
    .orderBy(desc(rescueEpisode.openedAt), desc(sql`rowid`))
    .all();
}

export function insertEpisode(
  w: WriteContext,
  fields: Fields<Episode>,
): Episode {
  const record: Episode = { ...newRecord(w), ...fields };
  w.tx.insert(rescueEpisode).values(record).run();
  return queue(w, "rescue_episode", record);
}

export function updateEpisode(
  w: WriteContext,
  current: Episode,
  changes: Partial<Fields<Episode>>,
): Episode {
  const record: Episode = {
    ...current,
    ...changes,
    ...nextRevision(w, current),
  };
  w.tx
    .update(rescueEpisode)
    .set(record)
    .where(eq(rescueEpisode.id, record.id))
    .run();
  return queue(w, "rescue_episode", record);
}

// Plans and outcomes are always reached through an episode that was already
// checked against its owner.

export function findPlan(tx: Tx | Database, episode: Episode): Plan | undefined {
  return tx
    .select()
    .from(actionPlan)
    .where(eq(actionPlan.episodeId, episode.id))
    .get();
}

export function insertPlan(w: WriteContext, fields: Fields<Plan>): Plan {
  const record: Plan = { ...newRecord(w), ...fields };
  w.tx.insert(actionPlan).values(record).run();
  return queue(w, "action_plan", record);
}

export function updatePlan(
  w: WriteContext,
  current: Plan,
  changes: Partial<Fields<Plan>>,
): Plan {
  const record: Plan = { ...current, ...changes, ...nextRevision(w, current) };
  w.tx
    .update(actionPlan)
    .set(record)
    .where(eq(actionPlan.id, record.id))
    .run();
  return queue(w, "action_plan", record);
}

export function findOutcome(tx: Tx | Database, episode: Episode): Outcome | undefined {
  return tx
    .select()
    .from(outcome)
    .where(eq(outcome.episodeId, episode.id))
    .get();
}

export function insertOutcome(
  w: WriteContext,
  fields: Fields<Outcome>,
): Outcome {
  const record: Outcome = { ...newRecord(w), ...fields };
  w.tx.insert(outcome).values(record).run();
  return queue(w, "outcome", record);
}
