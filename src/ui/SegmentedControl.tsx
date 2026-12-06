import { View } from "react-native";

import { haptic } from "./feedback";
import { PressIn } from "./PressIn";
import { Text } from "./Text";

/** 42 tall plus 3 above and below makes the 48 a finger needs. */
const SLOP = { top: 3, bottom: 3 };
/** The moving wrapper may shrink too, so a long label wraps instead. */
const SHRINK = { flexShrink: 1, minWidth: 0 };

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
      // Shrinks to fit, and each label may wrap, so large text never pushes
      // a choice off the screen. At normal size it is the design's 42 tall.
      className="max-w-full shrink flex-row overflow-hidden rounded-pill border border-border-subtle bg-bg-surface"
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
            outerStyle={SHRINK}
            className={`min-h-segment shrink items-center justify-center rounded-pill px-4 ${chosen ? "bg-primary-tint-strong" : ""}`}
          >
            <Text
              variant={chosen ? "tab-open" : "tab"}
              color={chosen ? "primary-text" : "text-muted"}
              className="text-center"
            >
              {option.label}
            </Text>
          </PressIn>
        );
      })}
    </View>
  );
}
