import { View } from "react-native";

import { Text } from "./Text";

/** The title and line under it on pages opened from Settings. */
export function PageHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View className="gap-1 px-6 pt-4">
      <Text heading variant="display-title" color="ink">
        {title}
      </Text>
      <Text variant="subtitle-lg" color="text">
        {subtitle}
      </Text>
    </View>
  );
}
