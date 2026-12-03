import { View } from "react-native";

import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { Icon } from "@/ui/Icon";
import { PressIn } from "@/ui/PressIn";
import { Text } from "@/ui/Text";

type Props = {
  label: string;
  checked: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
};

/**
 * "Yes, I did start", for Finished or Started only before a confirmed start.
 * Never ticked for the user: the brief rules out false completion.
 */
export function StartConfirm({ label, checked, error, onChange }: Props) {
  return (
    <View className="gap-2">
      <PressIn
        style={SMOOTH}
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityHint={error}
        aria-checked={checked}
        onPress={() => {
          haptic("select");
          onChange(!checked);
        }}
        className="min-h-touch flex-row items-center gap-4 rounded-md px-3 py-2 active:bg-primary-tint"
      >
        <View
          style={SMOOTH}
          className={`h-8 w-8 items-center justify-center rounded-sm border-field ${
            checked ? "border-primary bg-primary" : "border-border-control bg-bg-surface"
          }`}
          aria-hidden
        >
          {checked ? <Icon name="check" color="on-primary" size={20} /> : null}
        </View>
        <Text variant="body-lg" color="ink" className="flex-1">
          {label}
        </Text>
      </PressIn>
      {error ? (
        <View className="flex-row items-start gap-2 px-3">
          <Icon name="info" size={20} />
          <Text variant="caption" className="flex-1">
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
