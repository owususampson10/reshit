import { View } from "react-native";

import { Icon } from "./Icon";
import { Text } from "./Text";

/** A short line under a control: why it stayed off, or what just happened. */
export function Notice({ children }: { children: string }) {
  return (
    <View className="flex-row items-start gap-2 px-3">
      <Icon name="info" size={20} />
      <Text selectable variant="caption" className="flex-1">
        {children}
      </Text>
    </View>
  );
}
