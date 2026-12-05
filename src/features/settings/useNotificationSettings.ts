import { useCallback, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";

import {
  askForReminders,
  remindersSupported,
  scheduleTestReminder,
} from "@/device/notifications";
import { returnMessageChosen } from "@/domain/settings";
import { setReturnMessage } from "@/domain/usecases";
import { refreshReturnMessage } from "@/features/cue/reminders";
import { useCtx } from "@/features/profile/useCtx";
import { strings } from "@/strings/en";
import { haptic } from "@/ui/feedback";
import { useFreshRead } from "@/ui/useFreshRead";

import { usePermission } from "./usePermission";

const t = strings.notifications;

/**
 * What the Notifications page shows and does. Nothing here asks for
 * permission until the user switches the message on or sends a test.
 */
export function useNotificationSettings() {
  const ctx = useCtx();
  const ownerId = ctx?.ownerId;
  const [permission, setPermission] = usePermission();
  const read = useCallback(() => {
    if (!ctx) return false;
    try {
      return returnMessageChosen(ctx);
    } catch (cause) {
      if (__DEV__)
        console.error("Couldn't read the return message choice", cause);
      return false;
    }
    // ctx is rebuilt each render; the owner is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);
  const [messageOn, refresh] = useFreshRead(read);
  const [notice, setNotice] = useState<string | null>(null);
  const busy = useRef(false);

  function say(message: string, kind: "success" | "error") {
    setNotice(message);
    haptic(kind);
    AccessibilityInfo.announceForAccessibility(message);
  }

  /** Asks the phone only if it hasn't been asked; false if not allowed. */
  async function allowed() {
    const now = await askForReminders();
    setPermission(now);
    if (!now.granted) say(t.needsPermission, "error");
    return now.granted;
  }

  async function switchMessage(on: boolean) {
    if (!ctx || busy.current) return;
    busy.current = true;
    try {
      if (on && !(await allowed())) return;
      const result = setReturnMessage(ctx, { on });
      if (!result.ok) throw new Error(result.error);
      setNotice(null);
      refresh();
    } catch (cause) {
      if (__DEV__) console.error("Return message didn't save", cause);
      say(strings.common.notSaved, "error");
      refresh();
    } finally {
      busy.current = false;
    }
    // The choice is kept either way; the phone catches up on its next check.
    refreshReturnMessage(ctx).catch((cause) => {
      if (__DEV__) console.error("Return message didn't update", cause);
    });
  }

  async function sendTest() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (!(await allowed())) return;
      await scheduleTestReminder();
      say(t.testSent, "success");
    } catch (cause) {
      if (__DEV__) console.error("Test reminder not set", cause);
      say(t.testNotSent, "error");
    } finally {
      busy.current = false;
    }
  }

  const status = !remindersSupported
    ? t.status.web
    : !permission
      ? null
      : permission.granted
        ? t.status.granted
        : permission.canAskAgain
          ? t.status.undetermined
          : t.status.denied;
  const denied =
    remindersSupported &&
    permission !== null &&
    !permission.granted &&
    !permission.canAskAgain;

  return { status, denied, messageOn, notice, switchMessage, sendTest };
}
