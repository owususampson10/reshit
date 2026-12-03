import { useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  type PressableProps,
  type ViewStyle,
} from "react-native";

import { useReduceMotion } from "./useReduceMotion";

const SUNK = 0.97;
const MS = 120;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

type Props = PressableProps & {
  className?: string;
  /** Layout for the moving wrapper, such as flex: 1 in a row. */
  outerStyle?: ViewStyle;
};

/**
 * A Pressable that sinks a little while a finger is on it, the same on iPhone
 * and Android. Feedback starts on press-in; the action still runs on release.
 * Two states only, so the built-in Animated on the native driver is enough.
 */
export function PressIn({ outerStyle, onPressIn, onPressOut, ...rest }: Props) {
  const reduce = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));

  function sink(to: number) {
    if (reduce) return;
    Animated.timing(scale, {
      toValue: to,
      duration: MS,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }

  return (
    <Animated.View
      testID="press-in"
      style={[outerStyle, { transform: [{ scale }] }]}
    >
      <Pressable
        {...rest}
        onPressIn={(event) => {
          sink(SUNK);
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          sink(1);
          onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}
