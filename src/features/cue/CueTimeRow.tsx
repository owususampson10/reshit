import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { Platform, Pressable, View } from "react-native";

import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { Icon } from "@/ui/Icon";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";

type Props = {
  kind: "date" | "time";
  label: string;
  /** "(optional)" after the label. Left out for a time that must be set. */
  optional?: string;
  placeholder: string;
  /** Remove; left out when the time can't be removed. */
  clearLabel?: string;
  doneLabel: string;
  value: Date | null;
  /** What the picker shows before anything is picked. */
  suggested: Date;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (value: Date | null) => void;
  /** For tests: the picker's id is `${testID}-picker` or `-dialog`. */
  testID?: string;
};

export function formatCueValue(kind: "date" | "time", at: Date): string {
  return kind === "date"
    ? at.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
    : at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

const startOfToday = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

/**
 * A row from 06_Cue.png that opens the phone's own picker.
 * - iPhone: the picker opens under the row, as in Calendar, with Remove and Done.
 * - Android: the Material dialog; a set value gets a × to remove it.
 */
export function CueTimeRow({
  kind,
  label,
  optional,
  placeholder,
  clearLabel,
  doneLabel,
  value,
  suggested,
  open,
  onOpenChange,
  onChange,
  testID = `cue-${kind}`,
}: Props) {
  const theme = useTheme();
  // Platform.OS rather than EXPO_OS, so tests can try each platform.
  const android = Platform.OS === "android";
  const shown = value ? formatCueValue(kind, value) : placeholder;

  function pick(at: Date) {
    haptic("select");
    onChange(at);
    if (android) onOpenChange(false);
  }

  return (
    <View className="gap-2">
      <View
        style={SMOOTH}
        className="min-h-cue-row flex-row items-center rounded-md border border-border-control bg-bg-surface"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${optional ? `${label} ${optional}` : label}, ${shown}`}
          aria-expanded={android ? undefined : open}
          onPress={() => onOpenChange(!open)}
          style={SMOOTH}
          className="min-h-cue-row flex-1 flex-row items-center gap-5 rounded-md py-2 pl-5 pr-4 active:bg-primary-tint"
        >
          <Icon name={kind === "date" ? "calendar" : "clock"} size={30} />
          <View className="flex-1">
            <View className="flex-row flex-wrap gap-1">
              <Text variant="caption" color="ink">
                {label}
              </Text>
              {optional ? (
                <Text variant="caption" color="text-muted">
                  {optional}
                </Text>
              ) : null}
            </View>
            <Text variant="body-lg" color={value ? "ink" : "text-muted"}>
              {shown}
            </Text>
          </View>
          {android && value && clearLabel ? null : <Icon name="chevron-down" />}
        </Pressable>
        {android && value && clearLabel ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            onPress={() => onChange(null)}
            className="min-h-touch min-w-touch items-center justify-center pr-2 active:bg-primary-tint"
          >
            <Icon name="close" />
          </Pressable>
        ) : null}
      </View>

      {open && android ? (
        <DateTimePicker
          testID={`${testID}-dialog`}
          mode={kind}
          value={value ?? suggested}
          minimumDate={kind === "date" ? startOfToday() : undefined}
          accentColor={theme.colors.primary}
          onValueChange={(_event, at) => pick(at)}
          onDismiss={() => onOpenChange(false)}
        />
      ) : null}

      {open && !android ? (
        <View
          style={SMOOTH}
          className="gap-2 rounded-md border border-border-subtle bg-bg-surface p-3"
        >
          <DateTimePicker
            testID={`${testID}-picker`}
            mode={kind}
            display={kind === "date" ? "inline" : "spinner"}
            value={value ?? suggested}
            minimumDate={kind === "date" ? startOfToday() : undefined}
            accentColor={theme.colors.primary}
            onValueChange={(_event, at) => pick(at)}
          />
          <View className="flex-row justify-between">
            {value && clearLabel ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onChange(null);
                  onOpenChange(false);
                }}
                className="min-h-touch justify-center px-2 active:opacity-60"
              >
                <Text variant="button-secondary" color="primary-text">
                  {clearLabel}
                </Text>
              </Pressable>
            ) : (
              <View />
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                // Done keeps what the picker shows, even if it wasn't moved.
                if (!value) onChange(suggested);
                onOpenChange(false);
              }}
              className="min-h-touch justify-center px-2 active:opacity-60"
            >
              <Text variant="button-secondary" color="primary-text">
                {doneLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
