import { useCallback, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, View } from "react-native";

import {
  askForReminders,
  openPhoneSettings,
  remindersSupported,
  scheduleTestReminder,
} from "@/device/notifications";
import { returnMessageChosen } from "@/domain/settings";
import { setReturnMessage } from "@/domain/usecases";
import { refreshReturnMessage } from "@/features/cue/reminders";
import { useCtx } from "@/features/profile/useCtx";
import { usePermission } from "@/features/settings/usePermission";
import { useSupport } from "@/features/support/useSupport";
import { strings } from "@/strings/en";
import { Button } from "@/ui/Button";
import { haptic } from "@/ui/feedback";
import { Icon } from "@/ui/Icon";
import { Panel } from "@/ui/Panel";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { Toggle } from "@/ui/Toggle";
import { TopBar } from "@/ui/TopBar";
import { useFreshRead } from "@/ui/useFreshRead";
import { backToSettings } from "@/features/settings/leave";

const t = strings.notifications;

/**
 * RS12 and the brief's Notifications page. No picture: it follows Support
 * level's layout. Opening it never asks for permission; switching the
 * message on or sending a test does, at that moment only.
 */
export default function NotificationsScreen() {
  const ctx = useCtx();
  const ownerId = ctx?.ownerId;
  const [support] = useSupport();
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
  const guided = support.level === "guided";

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

  return (
    <Screen bleed top={<TopBar onBack={backToSettings} title={t.bar} />}>
      <View className="gap-1 px-6 pt-4">
        <Text heading variant="display-title" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle-lg" color="text">
          {t.subtitle}
        </Text>
      </View>
      <View className="gap-3 px-2 pt-6">
        {status ? (
          <Panel>
            <View className="min-h-row flex-row items-center gap-5 py-3 pl-6 pr-4">
              <Icon name="bell" size={32} />
              <View className="flex-1 items-start gap-1">
                <Text variant="label" color="ink">
                  {status}
                </Text>
                {denied ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={openPhoneSettings}
                    className="min-h-touch justify-center active:opacity-60"
                  >
                    <Text variant="caption" color="primary-text">
                      {t.openSettings}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </Panel>
        ) : null}
        {remindersSupported ? (
          <>
            <Panel>
              <View className="min-h-row flex-row items-center gap-5 py-3 pl-6 pr-4">
                <Icon name="moon" size={32} />
                <View className="flex-1" aria-hidden>
                  <Text variant="label" color="ink">
                    {t.returnMessage}
                  </Text>
                  <Text variant="caption" color="text-subtle">
                    {t.returnMessageDetail}
                  </Text>
                </View>
                <Toggle
                  label={t.returnMessage}
                  hint={
                    guided
                      ? t.returnMessageDetail
                      : t.notAtLevel(strings.support.levels[support.level].name)
                  }
                  on={messageOn}
                  disabled={!guided}
                  onChange={(on) => void switchMessage(on)}
                />
              </View>
            </Panel>
            {guided ? null : (
              <View className="flex-row items-start gap-2 px-3">
                <Icon name="info" size={20} />
                <Text variant="caption" className="flex-1">
                  {t.notAtLevel(strings.support.levels[support.level].name)}
                </Text>
              </View>
            )}
            {notice ? (
              <View className="flex-row items-start gap-2 px-3">
                <Icon name="info" size={20} />
                <Text selectable variant="caption" className="flex-1">
                  {notice}
                </Text>
              </View>
            ) : null}
          </>
        ) : null}
      </View>
      {remindersSupported ? (
        <View className="px-4 pt-6">
          <Button
            kind="secondary"
            label={t.test}
            onPress={() => void sendTest()}
          />
        </View>
      ) : null}
    </Screen>
  );
}
