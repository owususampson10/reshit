import type { ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { strings } from "@/strings/en";

import { Text } from "./Text";

/**
 * Width that Back, the longest title and Cancel need side by side at normal
 * text size. Below it the title gets its own line, so nothing is squeezed.
 */
const ONE_LINE_WIDTH = 340;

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
}: {
  label: string;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-touch min-w-touch flex-row items-center justify-center gap-1 active:opacity-70"
    >
      {children}
      <Text variant="button-secondary" color="primary-text">
        {label}
      </Text>
    </Pressable>
  );
}

export function TopBar({ onBack, onCancel, title }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const below = width < ONE_LINE_WIDTH * fontScale;

  const heading = title ? (
    <Text heading variant="heading" color="ink" className="text-center">
      {title}
    </Text>
  ) : null;

  return (
    <View className="px-6">
      <View
        testID="top-bar-row"
        className="flex-row items-center justify-between gap-2"
      >
        {/* Equal sides keep the title in the middle. */}
        <View className="flex-1 items-start">
          <BarButton label={strings.common.back} onPress={onBack}>
            {/* A drawn chevron. Task 11 swaps in the icon set. */}
            <View
              aria-hidden
              className="h-3 w-3 rotate-45 border-b-2 border-l-2 border-primary-text"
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
