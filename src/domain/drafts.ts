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
export function loadDutyDraft(
  db: Database,
  ownerId: string,
): DutyDraft | null {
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
