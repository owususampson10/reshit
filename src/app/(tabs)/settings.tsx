import { router } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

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

// Tasks 20, 24 and 25 make the other rows work.
export default function Settings() {
  const { preference, setPreference } = useTheme();
  const transition = useTransition();
  const [support] = useSupport();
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
          <Row icon="bell" title={t.notifications} />
          <Row icon="moon" title={t.quietHours} value={t.off} />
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
          <View className="flex-row items-center pl-5">
            <Text variant="lead" color="ink" aria-hidden>
              Aa
            </Text>
            <View className="ml-5 min-h-row flex-1 gap-1 py-2 pr-4">
              <Text variant="label" color="ink">
                {t.textSize}
              </Text>
              {/* Task 24 makes this slide. */}
              <View className="flex-row items-center gap-3" aria-hidden>
                <Text color="text-muted">A</Text>
                <View className="h-1 flex-1 justify-center rounded-pill bg-track">
                  <View className="h-1 w-half rounded-pill bg-primary" />
                  <View className="absolute left-half h-8 w-8 rounded-pill border border-border-subtle bg-on-primary" />
                </View>
                <Text variant="heading" color="text-muted">
                  A
                </Text>
              </View>
            </View>
          </View>
        </Panel>
        <Panel>
          <Row icon="shield" title={t.privacy} />
          <Row icon="export" title={t.export} />
          <Row icon="trash" title={t.delete} />
          <Row icon="cart" title={t.purchases} last />
        </Panel>
      </View>
    </TabScreen>
  );
}
