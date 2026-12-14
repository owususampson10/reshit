import { View } from "react-native";

import { SMOOTH } from "./corners";
import { Icon } from "./Icon";
import { PressIn } from "./PressIn";
import { Text } from "./Text";

const KINDS = {
  primary: {
    box: "rounded-lg bg-primary active:bg-primary-pressed",
    height: "min-h-button py-2",
    variant: "button",
    color: "on-primary",
    underline: "",
  },
  /** Only for the one tap that destroys data, so it never looks like the safe choice. */
  danger: {
    box: "rounded-lg bg-danger active:bg-danger-pressed",
    height: "min-h-button py-2",
    variant: "button",
    color: "on-primary",
    underline: "",
  },
  secondary: {
    box: "rounded-md bg-primary-tint-strong active:bg-primary-tint",
    height: "min-h-button-secondary py-2",
    variant: "button-secondary",
    color: "primary-text",
    underline: "",
  },
  link: {
    box: "active:opacity-70",
    height: "min-h-touch py-2",
    variant: "button-secondary",
    color: "primary-text",
    underline: "underline",
  },
} as const;

type Props = {
  label: string;
  onPress: () => void;
  kind?: keyof typeof KINDS;
  /** For links: an arrow in place of the underline. */
  chevron?: boolean;
  /** Shorter, for inside a banner. */
  compact?: boolean;
  /** A bigger label, for the one button of Resume (as in its picture). */
  large?: boolean;
  /** Disables the button and says why, next to it and to screen readers. */
  disabledReason?: string;
};

export function Button({
  label,
  onPress,
  kind = "primary",
  chevron = false,
  compact = false,
  large = false,
  disabledReason,
}: Props) {
  const { box, height, variant, color, underline } = KINDS[kind];
  const disabled = disabledReason !== undefined;

  return (
    <View className="gap-2">
      <PressIn
        accessibilityRole="button"
        style={SMOOTH}
        accessibilityHint={disabledReason}
        disabled={disabled}
        onPress={onPress}
        className={`flex-row items-center justify-center gap-1 px-5 ${box} ${compact ? "min-h-touch py-1" : height} ${disabled ? "opacity-40" : ""}`}
      >
        <Text variant={compact ? "button-secondary" : large ? "button-large" : variant} color={color} className={`shrink text-center ${chevron ? "" : underline}`}>
          {label}
        </Text>
        {chevron ? (
          <Icon name="chevron-right" color={color} size={20} />
        ) : null}
      </PressIn>
      {disabled ? (
        <Text variant="caption" color="text-muted" className="text-center">
          {disabledReason}
        </Text>
      ) : null}
    </View>
  );
}
