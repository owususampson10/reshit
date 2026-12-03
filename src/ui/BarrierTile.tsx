import { View } from "react-native";

import type { Barrier } from "@/domain/barriers";

import { BarrierIcon } from "./BarrierIcon";
import { SMOOTH } from "./corners";
import { haptic } from "./feedback";
import { Icon } from "./Icon";
import { PressIn } from "./PressIn";
import { useDesignScale } from "./scale";
import { Text } from "./Text";

type Props = {
  barrier: Barrier;
  label: string;
  /** How the label is drawn, if not on one line. Screen readers get `label`. */
  lines?: string;
  chosen: boolean;
  onPress: () => void;
};

const FILL = { flex: 1 };

/** One answer to "What is in the way?". Chosen shows a tick, not just colour. */
export function BarrierTile({
  barrier,
  label,
  lines,
  chosen,
  onPress,
}: Props) {
  const scale = useDesignScale();
  return (
    <PressIn
      outerStyle={FILL}
      style={SMOOTH}
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={chosen}
      onPress={() => {
        haptic("select");
        onPress();
      }}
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
        {lines ?? label}
      </Text>
    </PressIn>
  );
}
