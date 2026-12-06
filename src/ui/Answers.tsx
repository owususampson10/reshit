import { View } from "react-native";

import { Text } from "./Text";

/** Short headed answers, as on Help and Privacy. The answers can be copied. */
export function Answers({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <>
      {items.map(({ q, a }) => (
        <View key={q} className="gap-1">
          <Text heading variant="heading" color="ink">
            {q}
          </Text>
          <Text selectable variant="body" color="text">
            {a}
          </Text>
        </View>
      ))}
    </>
  );
}
