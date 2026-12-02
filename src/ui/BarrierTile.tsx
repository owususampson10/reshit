import { Pressable, View } from "react-native";

import type { Barrier } from "@/domain/barriers";

import { BarrierIcon } from "./BarrierIcon";
import { Icon } from "./Icon";
import { useDesignScale } from "./scale";
import { Text } from "./Text";

type Props = {
  barrier: Barrier;
  label: string;
  chosen: boolean;
  onPress: () => void;
};

/** One answer to "What is in the way?". Chosen shows a tick, not just colour. */
export function BarrierTile({ barrier, label, chosen, onPress }: Props) {
  const scale = useDesignScale();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={chosen}
      onPress={onPress}
      className={`min-h-tile flex-1 items-center justify-center gap-1 rounded-lg px-2 py-3 ${
        chosen
          ? "border-tile-chosen border-primary bg-primary-tint-strong"
          : "border-field border-border-subtle bg-bg-surface"
      }`}
    >
      {chosen ? (
        <View
          testID="barrier-tick"
          className="absolute right-3 top-3 h-8 w-8 items-center justify-center rounded-pill bg-primary"
          aria-hidden
        >
          <Icon name="check" color="on-primary" size={20} />
        </View>
      ) : null}
      <BarrierIcon barrier={barrier} width={92 * scale} />
      <Text variant="button-secondary" color="ink" className="text-center">
        {label}
      </Text>
    </Pressable>
  );
}
