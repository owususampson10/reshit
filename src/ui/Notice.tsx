import { useEffect } from "react";
import { AccessibilityInfo, View } from "react-native";

import { Icon } from "./Icon";
import { Text } from "./Text";

/**
 * A short line under a control: why it stayed off, or what just happened.
 * With `announce`, screen readers say it when it appears or changes: Android
 * through the live region, iPhone (which has no live regions) out loud.
 */
export function Notice({
  children,
  announce = false,
}: {
  children: string;
  announce?: boolean;
}) {
  useEffect(() => {
    if (announce) AccessibilityInfo.announceForAccessibility(children);
  }, [announce, children]);
  return (
    <View
      accessibilityLiveRegion={announce ? "polite" : "none"}
      className="flex-row items-start gap-2 px-3"
    >
      <Icon name="info" size={20} />
      <Text selectable variant="caption" className="flex-1">
        {children}
      </Text>
    </View>
  );
}
