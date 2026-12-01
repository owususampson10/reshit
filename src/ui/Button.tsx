import { Pressable, View } from "react-native";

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
  /** Disables the button and says why, next to it and to screen readers. */
  disabledReason?: string;
};

export function Button({
  label,
  onPress,
  kind = "primary",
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
        className={`items-center justify-center px-5 py-2 ${box} ${disabled ? "opacity-40" : ""}`}
      >
        <Text variant={variant} color={color} className={`text-center ${underline}`}>
          {label}
        </Text>
      </Pressable>
      {disabled ? (
        <Text variant="caption" color="text-muted" className="text-center">
          {disabledReason}
        </Text>
      ) : null}
    </View>
  );
}
