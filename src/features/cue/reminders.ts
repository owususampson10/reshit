import { router, usePathname } from "expo-router";
import { useCallback, useEffect } from "react";
import { AppState } from "react-native";

import {
  cancelReminders,
  cancelReturnMessage,
  remindersAllowed,
  scheduledReminders,
  scheduleReturnMessage,
  useReminderTap,
} from "@/device/notifications";
import { returnMessageAt } from "@/domain/resume";
import {
  quietHours,
  reminderTapped,
  remindersToCancel,
  returnMessageWanted,
  type Ctx,
} from "@/domain/usecases";

/** Cancels every reminder whose attempt is no longer waiting. */
export async function syncReminders(ctx: Ctx) {
  const drop = remindersToCancel(ctx, await scheduledReminders());
  if (drop.length) await cancelReminders(drop);
}

/**
 * Opening the app pushes the return message a week ahead, so it only goes
 * off after a quiet week, and only once. Only if the user opted in and the
 * phone already allows reminders: this never asks.
 */
export async function refreshReturnMessage(ctx: Ctx) {
  if (returnMessageWanted(ctx) && (await remindersAllowed())) {
    await scheduleReturnMessage(returnMessageAt(ctx.now(), quietHours(ctx)));
  } else {
    await cancelReturnMessage();
  }
}

function logged(task: Promise<unknown>) {
  task.catch((cause) => {
    if (__DEV__) console.error("Reminders didn't update", cause);
  });
}

/**
 * Keeps the phone's reminders in step with the database, and handles taps.
 * Every close, switch or start moves to another screen, so checking on each
 * screen change (and on coming back to the app) covers them all in one place.
 */
export function useReminders(ctx: Ctx | null) {
  const pathname = usePathname();
  const ownerId = ctx?.ownerId ?? null;

  useEffect(() => {
    if (!ctx) return;
    logged(syncReminders(ctx));
    // ctx is rebuilt each render; the owner and screen are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, pathname]);

  useEffect(() => {
    if (!ctx) return;
    logged(refreshReturnMessage(ctx));
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      logged(syncReminders(ctx));
      logged(refreshReturnMessage(ctx));
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  const onTap = useCallback(
    (episodeId: string | null) => {
      // The id came from outside the app: only an open attempt of this owner
      // counts. Either way the user lands on Now, where that duty is.
      if (ctx && episodeId) {
        try {
          reminderTapped(ctx, { episodeId });
        } catch (cause) {
          if (__DEV__) console.error("Reminder tap not saved", cause);
        }
      }
      router.navigate("/");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ownerId],
  );
  useReminderTap(ownerId !== null, onTap);
}
