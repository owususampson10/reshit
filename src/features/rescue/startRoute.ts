import { savePlanDraft } from "@/domain/drafts";
import { chooseBarrier, lastAction, startDirect, type Ctx } from "@/domain/usecases";
import { findOpenEpisode, type Duty } from "@/db/repositories";

export type StartHref = "/barrier" | "/first-action" | "/action";

/**
 * Where Now's Start now leads (RS-F11: a step you already have skips the
 * barrier).
 * - An active or started attempt goes back to Action mode.
 * - A step that was closed unfinished starts again, straight to Action mode.
 * - A next action from Outcome opens First action with it filled in, barrier
 *   skipped, so only "How will you know you started?" is left.
 * - Otherwise, the barrier questions.
 */
export function startFromNow(ctx: Ctx, duty: Duty): StartHref {
  const state = findOpenEpisode(ctx.db, duty)?.state;
  if (state === "ACTIVE" || state === "STARTED") return "/action";
  if (state) return "/barrier";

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
