import { View } from "react-native";

import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { PressIn } from "@/ui/PressIn";
import { Spark } from "@/ui/Spark";
import { Text } from "@/ui/Text";

type Props = {
  name: string;
  detail: string;
  chosen: boolean;
  onPress: () => void;
};

/**
 * One level in 11_Support_Level.png: a radio circle, the name and what it
 * gives. A custom radio, because iOS has no native one; it is announced as a
 * radio button, checked or not, on both phones.
 */
export function LevelChoice({ name, detail, chosen, onPress }: Props) {
  return (
    <PressIn
      style={SMOOTH}
      accessibilityRole="radio"
      accessibilityLabel={`${name}, ${detail}`}
      aria-checked={chosen}
      onPress={() => {
        if (!chosen) haptic("select");
        onPress();
      }}
      className={`min-h-choice flex-row items-center gap-6 rounded-lg py-3 pl-6 pr-4 ${
        chosen
          ? "border-tile-chosen border-primary bg-primary-tint-strong"
          : "border-field border-border-control bg-bg-surface"
      }`}
    >
      <View
        aria-hidden
        className={`h-radio w-radio items-center justify-center rounded-pill border-tile-chosen ${
          // radio-on: the picture's green in Light, a lighter green in Dark
          // (primary there is under 3:1 on the tint).
          chosen ? "border-radio-on" : "border-text-muted"
        }`}
      >
        {chosen ? <View className="h-3 w-3 rounded-pill bg-radio-on" /> : null}
      </View>
      <View className="flex-1">
        <Text variant="heading" color="ink">
          {name}
        </Text>
        <Text variant="subtitle" color="text">
          {detail}
        </Text>
      </View>
      {chosen ? (
        <View className="absolute right-6 top-3">
          <Spark size={36} />
        </View>
      ) : null}
    </PressIn>
  );
}
