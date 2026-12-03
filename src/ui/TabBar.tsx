import type { BottomTabBarProps } from "expo-router/js-tabs";
import { Platform, Pressable, View } from "react-native";

import { SMOOTH } from "./corners";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

const ICONS: Record<string, IconName> = {
  index: "home",
  reflection: "reflection",
  settings: "settings",
};

/** Three long words side by side can't grow without limit. */
const MAX_LABEL_GROWTH = 1.5;

export function TabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row gap-2 border-t border-border-subtle bg-bg-screen px-3 pt-1"
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
    >
      {state.routes.map((route, i) => {
        const icon = ICONS[route.name];
        if (!icon) return null;

        const open = state.index === i;
        const label = descriptors[route.key]?.options.title ?? route.name;
        const color = open ? "primary-text" : "tab-inactive";

        function press() {
          const event = emitter.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (open || event.defaultPrevented) return;
          // The tabs cross-fade by themselves; see (tabs)/_layout.tsx.
          navigateToTab(route.key);
        }

        return (
          <Pressable
            key={route.key}
            // The router does the same: "tab" isn't announced well on iOS.
            role={Platform.OS === "ios" ? "button" : "tab"}
            accessibilityLabel={label}
            aria-selected={open}
            onPress={press}
            style={SMOOTH}
            className={`min-h-button flex-1 items-center justify-center gap-0.5 rounded-lg py-1 ${open ? "bg-primary-tint-strong" : ""}`}
          >
            <Icon name={icon} color={color} filled={open} size={28} />
            <Text
              variant={open ? "tab-open" : "tab"}
              color={color}
              className="text-center"
              maxFontSizeMultiplier={MAX_LABEL_GROWTH}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
