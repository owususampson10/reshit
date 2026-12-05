import { savePlanDraft } from "@/domain/drafts";
import {
  chooseBarrier,
  lastAction,
  startDirect,
  startNow,
  type Ctx,
} from "@/domain/usecases";
import { findOpenEpisode, type Duty } from "@/db/repositories";

export type StartHref = "/barrier" | "/first-action" | "/action";

/**
 * Where Now's Start now leads (RS-F11: a step you already have skips the
 * barrier).
 * - An active or started attempt goes back to Action mode.
 * - A step waiting with a cue (READY) starts now, straight to Action mode.
 * - A step that was closed unfinished starts again, straight to Action mode.
 * - A next action from Outcome opens First action with it filled in, barrier
 *   skipped, so only "How will you know you started?" is left.
 * - Otherwise, the barrier questions.
 */
export function startFromNow(ctx: Ctx, duty: Duty): StartHref {
  const open = findOpenEpisode(ctx.db, duty);
  if (open?.state === "ACTIVE" || open?.state === "STARTED") return "/action";
  if (open?.state === "READY") {
    return startNow(ctx, { episodeId: open.id }).ok ? "/action" : "/barrier";
  }
  if (open) return "/barrier";

  if (startDirect(ctx, { dutyId: duty.id }).ok) return "/action";

  const last = lastAction(ctx, { dutyId: duty.id });
  if (last?.kind !== "next_action") return "/barrier";
  const opened = chooseBarrier(ctx, { dutyId: duty.id, barrier: null });
  if (!opened.ok) return "/barrier";
  savePlanDraft(ctx.db, ctx.ownerId, ctx.now, {
    episodeId: opened.value.id,
    action: last.text,
    startSignal: "",
  });
  return "/first-action";
}

/** startFromNow, but if saving fails the barrier questions still work. */
export function startOrBarrier(ctx: Ctx, duty: Duty): StartHref {
  try {
    return startFromNow(ctx, duty);
  } catch (cause) {
    // Nothing was saved.
    if (__DEV__) console.error("Start now didn't save", cause);
    return "/barrier";
  }
}
