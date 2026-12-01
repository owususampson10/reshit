import { Pressable, View } from "react-native";

import { Icon } from "./Icon";
import { Text } from "./Text";

const KINDS = {
  primary: {
    box: "min-h-button rounded-md bg-primary active:bg-primary-pressed",
    variant: "button",
    color: "on-primary",
    underline: "",
  },
  secondary: {
    box: "min-h-button-secondary rounded-md bg-primary-tint-strong active:bg-primary-tint",
    variant: "button-secondary",
    color: "primary-text",
    underline: "",
  },
  link: {
    box: "min-h-touch active:opacity-70",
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
  /** Disables the button and says why, next to it and to screen readers. */
  disabledReason?: string;
};

export function Button({
  label,
  onPress,
  kind = "primary",
  chevron = false,
  disabledReason,
}: Props) {
  const { box, variant, color, underline } = KINDS[kind];
  const disabled = disabledReason !== undefined;

  return (
    <View className="gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityHint={disabledReason}
        disabled={disabled}
        onPress={onPress}
        className={`flex-row items-center justify-center gap-1 px-5 py-2 ${box} ${disabled ? "opacity-40" : ""}`}
      >
        <Text variant={variant} color={color} className={`shrink text-center ${chevron ? "" : underline}`}>
          {label}
        </Text>
        {chevron ? (
          <Icon name="chevron-right" color={color} size={20} />
        ) : null}
      </Pressable>
      {disabled ? (
        <Text variant="caption" color="text-muted" className="text-center">
          {disabledReason}
        </Text>
      ) : null}
    </View>
  );
}
