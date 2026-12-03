import type { ReactNode } from "react";
import { View } from "react-native";

import { SMOOTH } from "./corners";

/** A bordered card, as used on Now, Reflection and Settings. */
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View
      style={SMOOTH}
      className={`overflow-hidden rounded-lg border border-border-subtle bg-bg-surface ${className}`}
    >
      {children}
    </View>
  );
}
