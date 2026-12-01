import type { ReactNode } from "react";
import { View } from "react-native";

/** For art that says nothing new. Screen readers skip it and taps pass through. */
export function Decorative({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View aria-hidden pointerEvents="none" className={className}>
      {children}
    </View>
  );
}
