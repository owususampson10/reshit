import { View } from "react-native";

import { haptic } from "./feedback";
import { PressIn } from "./PressIn";
import { Text } from "./Text";

/** 42 tall plus 3 above and below makes the 48 a finger needs. */
const SLOP = { top: 3, bottom: 3 };

type Props<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row overflow-hidden rounded-pill border border-border-subtle bg-bg-surface"
    >
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <PressIn
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            aria-checked={chosen}
            onPress={() => {
              if (chosen) return;
              haptic("select");
              onChange(option.value);
            }}
            // Shorter than a touch target, as in the design; this makes up the rest.
            hitSlop={SLOP}
            className={`h-segment justify-center rounded-pill px-4 ${chosen ? "bg-primary-tint-strong" : ""}`}
          >
            <Text
              variant={chosen ? "tab-open" : "tab"}
              color={chosen ? "primary-text" : "text-muted"}
            >
              {option.label}
            </Text>
          </PressIn>
        );
      })}
    </View>
  );
}
