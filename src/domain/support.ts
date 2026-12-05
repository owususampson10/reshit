import { and, count, eq, gt, isNotNull, isNull } from "drizzle-orm";

import {
  findProfile,
  updateProfile,
  type Database,
  type SupportPref,
  type WriteContext,
} from "../db/repositories";
import { reminder, rescueEpisode } from "../db/schema";
import type { Ctx } from "./usecases";

// RS11: how much help the app gives.
// - Guided: the barrier questions, cues, and reminders if the user wants them.
// - Light: cues only. No barrier questions, no reminders.
// - Independent: no prompts. No barrier questions, no cue step, no reminders.
// The app may offer less help once, after 3 confirmed starts at the current
// level. Only the user ever changes the level, either way, at any time.

export const SUPPORT_LEVELS = ["guided", "light", "independent"] as const;
export type SupportLevel = (typeof SUPPORT_LEVELS)[number];
export const OFFER_AFTER_STARTS = 3;

type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E };

const fail = <E extends string>(error: E) => ({ ok: false, error }) as const;
const ok = <T>(value: T) => ({ ok: true, value }) as const;

function inTransaction<T>(ctx: Ctx, action: (w: WriteContext) => T): T {
  return ctx.db.transaction((tx) =>
    action({ tx, ownerId: ctx.ownerId, now: ctx.now(), newId: ctx.newId }),
  );
}

function ownProfile(tx: WriteContext["tx"] | Database, ownerId: string) {
  const profile = findProfile(tx);
  return profile?.ownerId === ownerId ? profile : undefined;
}

/** The current level. Guided until the user picks another. */
export function supportLevel(ctx: Pick<Ctx, "db" | "ownerId">): SupportLevel {
  return ownProfile(ctx.db, ctx.ownerId)?.level ?? "guided";
}

/** Reminders and the return message are part of Guided only. */
export function remindersOn(ctx: Pick<Ctx, "db" | "ownerId">): boolean {
  return supportLevel(ctx) === "guided";
}

function lighter(level: SupportLevel): SupportLevel | null {
  return SUPPORT_LEVELS[SUPPORT_LEVELS.indexOf(level) + 1] ?? null;
}

function offerFor(tx: WriteContext["tx"] | Database, profile: SupportPref): SupportLevel | null {
  const next = lighter(profile.level);
  if (!next || profile.offerDeclinedAt) return null;
  // Counted like Reflection counts them: starts the user confirmed.
  const since = profile.levelSetAt ?? profile.createdAt;
  const [row] = tx
    .select({ n: count() })
    .from(rescueEpisode)
    .where(
      and(
        eq(rescueEpisode.ownerId, profile.ownerId),
        isNull(rescueEpisode.deletedAt),
        isNotNull(rescueEpisode.startedAt),
        gt(rescueEpisode.startedAt, since),
      ),
    )
    .all();
  return (row?.n ?? 0) >= OFFER_AFTER_STARTS ? next : null;
}

/** The lighter level the app may offer now, or null. Never applied by itself. */
export function supportOffer(ctx: Pick<Ctx, "db" | "ownerId">): SupportLevel | null {
  const profile = ownProfile(ctx.db, ctx.ownerId);
  return profile ? offerFor(ctx.db, profile) : null;
}

/**
 * The user chose a level. `origin` says where the choice came from: the offer
 * (only while one is due, and only for the level offered) or the user's own
 * visit to Support level. Saving the same level again changes nothing.
 */
export function setSupportLevel(
  ctx: Ctx,
  input: { level: SupportLevel; origin: "user" | "offer" },
): Result<SupportLevel, "invalid" | "not_found" | "no_offer"> {
  if (!SUPPORT_LEVELS.includes(input.level)) return fail("invalid");
  return inTransaction(ctx, (w) => {
    const profile = ownProfile(w.tx, w.ownerId);
    if (!profile) return fail("not_found");
    if (input.origin === "offer" && offerFor(w.tx, profile) !== input.level) {
      return fail("no_offer");
    }
    if (profile.level === input.level) return ok(profile.level);

    if (input.level !== "guided") {
      // No reminders below Guided. Those not yet gone off are dropped; the
      // phone cancels any reminder without a row on its next check. A tapped
      // one stays, as the record of where that start came from.
      w.tx
        .delete(reminder)
        .where(and(eq(reminder.ownerId, w.ownerId), isNull(reminder.tappedAt)))
        .run();
    }
    updateProfile(w, profile, {
      level: input.level,
      supportOrigin: input.origin,
      levelSetAt: w.now.toISOString(),
      offerDeclinedAt: null,
    });
    return ok(input.level);
  });
}

/** "No thanks" to the offer: the level stays, and the offer doesn't return. */
export function declineSupportOffer(ctx: Ctx): Result<true, "not_found" | "no_offer"> {
  return inTransaction(ctx, (w) => {
    const profile = ownProfile(w.tx, w.ownerId);
    if (!profile) return fail("not_found");
    if (profile.offerDeclinedAt) return ok(true);
    if (!offerFor(w.tx, profile)) return fail("no_offer");
    updateProfile(w, profile, { offerDeclinedAt: w.now.toISOString() });
    return ok(true);
  });
}
