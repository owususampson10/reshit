import { Pressable, Switch, View } from "react-native";

import { SMOOTH } from "@/ui/corners";
import { Icon } from "@/ui/Icon";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";

type Props = {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  /** Why the switch stayed off, if it did. */
  notice?: string | null;
  action?: { label: string; onPress: () => void } | null;
};

/**
 * The Reminder row from 06_Cue.png, with the phone's own switch (the same
 * one as the focus timer) so it feels at home on iPhone and Android.
 */
export function ReminderRow({ label, on, onChange, notice, action }: Props) {
  const { colors } = useTheme();
  return (
    <View className="gap-2">
      <View
        style={SMOOTH}
        className="min-h-cue-row flex-row items-center gap-5 rounded-md border border-border-control bg-bg-surface py-2 pl-5 pr-4"
      >
        <Icon name="bell" size={30} />
        <Text variant="body-lg" color="ink" className="flex-1" aria-hidden>
          {label}
        </Text>
        <Switch
          accessibilityLabel={label}
          accessibilityHint={notice ?? undefined}
          value={on}
          onValueChange={onChange}
          trackColor={{ false: colors.track, true: colors.primary }}
          thumbColor={colors["on-primary"]}
          ios_backgroundColor={colors.track}
        />
      </View>
      {notice ? (
        <View className="flex-row items-start gap-2 px-3">
          <Icon name="info" size={20} />
          <View className="flex-1 items-start gap-1">
            <Text selectable variant="caption">
              {notice}
            </Text>
            {action ? (
              <Pressable
                accessibilityRole="button"
                onPress={action.onPress}
                className="min-h-touch justify-center active:opacity-60"
              >
                <Text variant="caption" color="primary-text">
                  {action.label}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}
