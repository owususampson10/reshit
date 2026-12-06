import type { WriteContext } from "../db/repositories";
import type { Ctx } from "./usecases";

// Shared by the smaller use-case modules (support, settings).

export type Result<T, E extends string> =
  { ok: true; value: T } | { ok: false; error: E };

export const fail = <E extends string>(error: E) =>
  ({ ok: false, error }) as const;
export const ok = <T>(value: T) => ({ ok: true, value }) as const;

/** Runs one write with the clock read once, so every row shares the time. */
export function inTransaction<T>(ctx: Ctx, action: (w: WriteContext) => T): T {
  return ctx.db.transaction((tx) =>
    action({ tx, ownerId: ctx.ownerId, now: ctx.now(), newId: ctx.newId }),
  );
}
