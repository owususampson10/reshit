import { findProfile, updateProfile, type WriteContext } from "../db/repositories";

import { minutes, type QuietHours } from "./reminder";
import type { Ctx } from "./usecases";

// RS12: settings kept with the profile, so they sync with it later.

type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E };

const fail = <E extends string>(error: E) => ({ ok: false, error }) as const;
const ok = <T>(value: T) => ({ ok: true, value }) as const;

function inTransaction<T>(ctx: Ctx, action: (w: WriteContext) => T): T {
  return ctx.db.transaction((tx) =>
    action({ tx, ownerId: ctx.ownerId, now: ctx.now(), newId: ctx.newId }),
  );
}

/** What switching quiet hours on starts with. */
export const DEFAULT_QUIET_HOURS = { start: "22:00", end: "07:00" } as const;

/**
 * Quiet hours, as local "HH:mm" times, or null for none. New reminders in
 * them are refused (see reminderTime); reminders already set keep their
 * times, because the user chose them.
 */
export function setQuietHours(
  ctx: Ctx,
  hours: { start: string; end: string } | null,
): Result<QuietHours, "invalid" | "same_times" | "not_found"> {
  if (hours) {
    if (minutes(hours.start) === null || minutes(hours.end) === null) return fail("invalid");
    if (hours.start === hours.end) return fail("same_times");
  }
  const next = hours ? { start: hours.start, end: hours.end } : null;
  return inTransaction(ctx, (w) => {
    const profile = findProfile(w.tx);
    if (profile?.ownerId !== w.ownerId) return fail("not_found");
    const now = profile.quietHours;
    const same = now === null || next === null ? now === next : now.start === next.start && now.end === next.end;
    if (!same) updateProfile(w, profile, { quietHours: next });
    return ok(next);
  });
}

/**
 * Whether the user switched on the message after a quiet week, whatever
 * the level. It is only sent at Guided (see returnMessageWanted).
 */
export function returnMessageChosen(ctx: Pick<Ctx, "db" | "ownerId">): boolean {
  const profile = findProfile(ctx.db);
  return profile?.ownerId === ctx.ownerId && profile.returnMessage;
}
