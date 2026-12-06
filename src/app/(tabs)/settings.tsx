import { router } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { TextSizeRow } from "@/features/settings/TextSizeRow";
import { showTime } from "@/features/settings/time";
import { useQuietHours } from "@/features/settings/useQuietHours";
import { useSupport } from "@/features/support/useSupport";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { SMOOTH } from "@/ui/corners";
import { Icon, type IconName } from "@/ui/Icon";
import { Panel } from "@/ui/Panel";
import { PressIn } from "@/ui/PressIn";
import { SegmentedControl } from "@/ui/SegmentedControl";
import { TabScreen } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";
import { useTransition } from "@/ui/Transition";

const t = strings.settings;
const THEMES = [
  { value: "light", label: t.light },
  { value: "dark", label: t.dark },
  { value: "system", label: t.system },
] as const;

function Row({
  icon,
  title,
  value,
  last = false,
  onPress,
  children,
}: {
  icon: IconName;
  title: string;
  value?: string;
  last?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  const row = (
    <View className="flex-row items-center pl-6">
      <Icon name={icon} size={32} />
      <View
        className={`ml-5 min-h-row flex-1 flex-row flex-wrap content-center items-center justify-between gap-2 py-1 pr-2 ${last ? "" : "border-b border-border-subtle"}`}
      >
        <View>
          <Text variant="label" color="ink">
            {title}
          </Text>
          {value ? (
            <Text variant="caption" color="text-subtle">
              {value}
            </Text>
          ) : null}
        </View>
        {children ?? <Icon name="chevron-right" />}
      </View>
    </View>
  );
  if (!onPress) return row;
  return (
    <PressIn
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      onPress={onPress}
    >
      {row}
    </PressIn>
  );
}

// Purchases is in 12_Settings.png but not in v1.0: it must be built or hidden before release.
export default function Settings() {
  const { preference, setPreference } = useTheme();
  const transition = useTransition();
  const [support] = useSupport();
  const [quiet] = useQuietHours();
  return (
    <TabScreen art={<Art name="settings" />} artTop={24} panelTop={117}>
      <View
        style={SMOOTH}
        className="-ml-2 self-start rounded-xl bg-lilac py-4 pl-8 pr-8"
      >
        <Text heading variant="display-title" color="ink">
          {strings.tabs.settings}
        </Text>
      </View>
      <View className="gap-3 px-1 pt-4">
        <Panel>
          <Row
            icon="bell"
            title={t.notifications}
            onPress={() => router.push("/notifications")}
          />
          <Row
            icon="moon"
            title={t.quietHours}
            value={
              quiet
                ? strings.quietHours.range(
                    showTime(quiet.start),
                    showTime(quiet.end),
                  )
                : t.off
            }
            onPress={() => router.push("/quiet-hours")}
          />
          {/* Not in 12_Settings.png. The brief needs a way to change the level
              at any time, so it sits with the other prompt settings. */}
          <Row
            icon="leaf"
            title={t.supportLevel}
            value={strings.support.levels[support.level].name}
            last
            onPress={() => router.push("/support")}
          />
        </Panel>
        <Panel>
          <Row icon="sun" title={t.theme}>
            <SegmentedControl
              label={t.theme}
              options={THEMES}
              value={preference}
              onChange={(theme) => transition(() => setPreference(theme))}
            />
          </Row>
          <TextSizeRow />
        </Panel>
        <Panel>
          <Row
            icon="shield"
            title={t.privacy}
            onPress={() => router.push("/privacy")}
          />
          <Row
            icon="export"
            title={t.export}
            onPress={() => router.push("/export")}
          />
          <Row
            icon="trash"
            title={t.delete}
            onPress={() => router.push("/delete")}
          />
          <Row icon="cart" title={t.purchases} last />
        </Panel>
        {/* Not in 12_Settings.png. The brief asks for Help with an FAQ. */}
        <Panel>
          <Row
            icon="info"
            title={t.help}
            last
            onPress={() => router.push("/help")}
          />
        </Panel>
      </View>
    </TabScreen>
  );
}
