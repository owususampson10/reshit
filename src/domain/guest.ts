import {
  findProfile,
  insertProfile,
  type Database,
} from "../db/repositories";

/** The guest's id, or null before they start. */
export function findGuest(db: Database): string | null {
  return findProfile(db)?.ownerId ?? null;
}

/** Creates the guest, or returns the one already there. */
export function startAsGuest(ctx: {
  db: Database;
  now: () => Date;
  newId: () => string;
}): string {
  return ctx.db.transaction((tx) => {
    const existing = findProfile(tx);
    if (existing) return existing.ownerId;

    const { ownerId } = insertProfile(
      { tx, ownerId: ctx.newId(), now: ctx.now(), newId: ctx.newId },
      {
        level: "guided",
        supportOrigin: "default",
        levelSetAt: null,
        offerDeclinedAt: null,
        probeOptIn: false,
        quietHours: null,
        reminders: false,
        returnMessage: false,
      },
    );
    return ownerId;
  });
}
