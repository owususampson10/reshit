import { Pressable, View } from "react-native";

import { openPhoneSettings, remindersSupported } from "@/device/notifications";
import { backToSettings } from "@/features/settings/leave";
import { useNotificationSettings } from "@/features/settings/useNotificationSettings";
import { useSupport } from "@/features/support/useSupport";
import { strings } from "@/strings/en";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { Notice } from "@/ui/Notice";
import { Panel } from "@/ui/Panel";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { Toggle } from "@/ui/Toggle";
import { TopBar } from "@/ui/TopBar";

const t = strings.notifications;

/**
 * RS12 and the brief's Notifications page. No picture: it follows Support
 * level's layout. Opening it never asks for permission; switching the
 * message on or sending a test does, at that moment only.
 */
export default function NotificationsScreen() {
  const [support] = useSupport();
  const { status, denied, messageOn, notice, switchMessage, sendTest } =
    useNotificationSettings();
  const guided = support.level === "guided";
  const notAtLevel = t.notAtLevel(strings.support.levels[support.level].name);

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
            {guided ? null : <Notice>{notAtLevel}</Notice>}
            {notice ? <Notice>{notice}</Notice> : null}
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
