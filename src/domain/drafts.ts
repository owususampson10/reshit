import { and, eq } from "drizzle-orm";

import type { Database } from "../db/repositories";
import { draft } from "../db/schema";

// Half-typed text, kept on this phone so it survives the app closing.
// Never queued for sync, and never checked: it isn't saved work yet.

/** Plenty for a 160-character title, but a huge paste can't fill the phone. */
export const DRAFT_MAX = 1000;
const KEY = "duty";

export type DutyDraft = { title: string; category: string | null };

const mine = (ownerId: string) =>
  and(eq(draft.ownerId, ownerId), eq(draft.key, KEY));

export function saveDutyDraft(
  db: Database,
  ownerId: string,
  now: () => Date,
  input: DutyDraft,
) {
  if (input.title === "" && input.category === null) {
    clearDutyDraft(db, ownerId);
    return;
  }
  const payload: DutyDraft = {
    title: input.title.slice(0, DRAFT_MAX),
    category: input.category?.slice(0, DRAFT_MAX) ?? null,
  };
  const updatedAt = now().toISOString();
  db.insert(draft)
    .values({ ownerId, key: KEY, payload, updatedAt })
    .onConflictDoUpdate({
      target: [draft.ownerId, draft.key],
      set: { payload, updatedAt },
    })
    .run();
}

/** Null when there's none, or when what's stored doesn't look like a draft. */
export function loadDutyDraft(db: Database, ownerId: string): DutyDraft | null {
  try {
    const row = db.select().from(draft).where(mine(ownerId)).get();
    const value = row?.payload as Partial<DutyDraft> | undefined;
    if (typeof value?.title !== "string") return null;
    const category = value.category ?? null;
    if (category !== null && typeof category !== "string") return null;
    return { title: value.title.slice(0, DRAFT_MAX), category };
  } catch {
    // Stored text that isn't JSON. A lost draft is better than a crash.
    return null;
  }
}

export function clearDutyDraft(db: Database, ownerId: string) {
  db.delete(draft).where(mine(ownerId)).run();
}

// Drafts tied to one attempt (episode). Each keeps the attempt's id, so a
// draft left from an earlier attempt is never shown on a new one.

type EpisodeKey = "plan" | "need" | "cue";
type Fields = Record<string, string>;

function saveFor(
  db: Database,
  ownerId: string,
  now: () => Date,
  key: EpisodeKey,
  episodeId: string,
  fields: Fields,
) {
  if (Object.values(fields).every((value) => value === "")) {
    clearFor(db, ownerId, key);
    return;
  }
  const payload: Fields = { episodeId };
  for (const [name, value] of Object.entries(fields)) {
    payload[name] = value.slice(0, DRAFT_MAX);
  }
  const updatedAt = now().toISOString();
  db.insert(draft)
    .values({ ownerId, key, payload, updatedAt })
    .onConflictDoUpdate({
      target: [draft.ownerId, draft.key],
      set: { payload, updatedAt },
    })
    .run();
}

/** Null when there's none, it's for another attempt, or it looks damaged. */
function loadFor(
  db: Database,
  ownerId: string,
  key: EpisodeKey,
  episodeId: string,
  names: readonly string[],
): Fields | null {
  try {
    const row = db
      .select()
      .from(draft)
      .where(and(eq(draft.ownerId, ownerId), eq(draft.key, key)))
      .get();
    const value = row?.payload as Record<string, unknown> | undefined;
    if (value?.episodeId !== episodeId) return null;
    const fields: Fields = {};
    for (const name of names) {
      // A field added since the draft was saved starts empty.
      const text = value[name] ?? "";
      if (typeof text !== "string") return null;
      fields[name] = text.slice(0, DRAFT_MAX);
    }
    return fields;
  } catch {
    return null;
  }
}

function clearFor(db: Database, ownerId: string, key: EpisodeKey) {
  db.delete(draft)
    .where(and(eq(draft.ownerId, ownerId), eq(draft.key, key)))
    .run();
}

export type PlanDraft = { action: string; startSignal: string };
const PLAN_FIELDS = ["action", "startSignal"] as const;

export const savePlanDraft = (
  db: Database,
  ownerId: string,
  now: () => Date,
  { episodeId, action, startSignal }: PlanDraft & { episodeId: string },
) => saveFor(db, ownerId, now, "plan", episodeId, { action, startSignal });

export const loadPlanDraft = (
  db: Database,
  ownerId: string,
  episodeId: string,
) => loadFor(db, ownerId, "plan", episodeId, PLAN_FIELDS) as PlanDraft | null;

export const clearPlanDraft = (db: Database, ownerId: string) =>
  clearFor(db, ownerId, "plan");

/** What a blocked user needs, half-typed on the Blocked screen. */
export const saveNeedDraft = (
  db: Database,
  ownerId: string,
  now: () => Date,
  { episodeId, need }: { episodeId: string; need: string },
) => saveFor(db, ownerId, now, "need", episodeId, { need });

export const loadNeedDraft = (
  db: Database,
  ownerId: string,
  episodeId: string,
): string | null =>
  loadFor(db, ownerId, "need", episodeId, ["need"])?.need ?? null;

export const clearNeedDraft = (db: Database, ownerId: string) =>
  clearFor(db, ownerId, "need");

/** The Cue screen, half done. Empty date or time means none picked. */
/** reminder is "on" or "". */
export type CueDraft = {
  cueText: string;
  date: string;
  time: string;
  reminder: string;
};
const CUE_FIELDS = ["cueText", "date", "time", "reminder"] as const;

export const saveCueDraft = (
  db: Database,
  ownerId: string,
  now: () => Date,
  { episodeId, ...fields }: CueDraft & { episodeId: string },
) => saveFor(db, ownerId, now, "cue", episodeId, fields);

export const loadCueDraft = (
  db: Database,
  ownerId: string,
  episodeId: string,
) => loadFor(db, ownerId, "cue", episodeId, CUE_FIELDS) as CueDraft | null;

export const clearCueDraft = (db: Database, ownerId: string) =>
  clearFor(db, ownerId, "cue");
