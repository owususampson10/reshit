import type { ReactNode } from "react";
import { Platform, View } from "react-native";

import { strings } from "@/strings/en";

import { Icon } from "./Icon";
import { PressIn } from "./PressIn";
import { Text } from "./Text";
import { useScreen } from "./textSize";

/**
 * Width that Back, the longest title and Cancel need side by side at normal
 * text size. Below it the title gets its own line, so nothing is squeezed.
 */
const ONE_LINE_WIDTH = 340;

const ANDROID = () => Platform.OS === "android";

type Props = {
  onBack: () => void;
  onCancel?: () => void;
  /** Only when the screen has no large title of its own. */
  title?: string;
};

function BarButton({
  label,
  onPress,
  children,
  hideLabel = false,
}: {
  label: string;
  onPress: () => void;
  children?: ReactNode;
  /** Still read out by screen readers. */
  hideLabel?: boolean;
}) {
  return (
    <PressIn
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-touch min-w-touch flex-row items-center justify-center gap-1 active:opacity-70"
    >
      {children}
      {hideLabel ? null : (
        <Text variant="button-secondary" color="primary-text">
          {label}
        </Text>
      )}
    </PressIn>
  );
}

export function TopBar({ onBack, onCancel, title }: Props) {
  const { width, fontScale } = useScreen();
  const below = width < ONE_LINE_WIDTH * fontScale;

  const heading = title ? (
    <Text heading variant="label" color="ink" className="text-center">
      {title}
    </Text>
  ) : null;

  return (
    <View className="px-2">
      <View
        testID="top-bar-row"
        className="flex-row items-center justify-between gap-2"
      >
        {/* Equal sides keep the title in the middle. */}
        <View className="flex-1 items-start">
          {/* Android's own back is a plain arrow; iOS keeps "‹ Back", as designed. */}
          <BarButton
            label={strings.common.back}
            onPress={onBack}
            hideLabel={ANDROID()}
          >
            <Icon
              name={ANDROID() ? "arrow-back" : "back"}
              color="primary-text"
            />
          </BarButton>
        </View>
        {below ? null : heading}
        <View className="flex-1 items-end">
          {onCancel ? (
            <BarButton label={strings.common.cancel} onPress={onCancel} />
          ) : null}
        </View>
      </View>
      {below && heading ? <View testID="top-bar-below">{heading}</View> : null}
    </View>
  );
}
