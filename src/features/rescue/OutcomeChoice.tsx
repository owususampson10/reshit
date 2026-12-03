import { View } from "react-native";

import type { OutcomeType } from "@/domain/episode";
import { SMOOTH } from "@/ui/corners";
import { haptic } from "@/ui/feedback";
import { Icon, type IconName } from "@/ui/Icon";
import { PressIn } from "@/ui/PressIn";
import { Text } from "@/ui/Text";

// Icons and chip tints as in 08_Outcome.png. Chips stay pale in both themes.
const LOOKS: Record<
  OutcomeType,
  { icon: IconName; chip: string; color: "primary" | "purple" | "ink" }
> = {
  finished: { icon: "check", chip: "bg-mint", color: "primary" },
  started_only: { icon: "play", chip: "bg-lilac-strong", color: "purple" },
  blocked: { icon: "wave", chip: "bg-peach", color: "ink" },
  deferred: { icon: "calendar", chip: "bg-sun-soft", color: "ink" },
  rested: { icon: "leaf", chip: "bg-mint", color: "primary" },
};

type Props = {
  type: OutcomeType;
  label: string;
  chosen: boolean;
  onPress: () => void;
};

/** One answer to "What happened?". All five look equal; chosen shows a tick. */
export function OutcomeChoice({ type, label, chosen, onPress }: Props) {
  const look = LOOKS[type];
  return (
    <PressIn
      style={SMOOTH}
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={chosen}
      onPress={() => {
        if (!chosen) haptic("select");
        onPress();
      }}
      className={`min-h-choice flex-row items-center gap-5 rounded-lg px-5 py-1 ${
        chosen
          ? "border-tile-chosen border-primary bg-primary-tint-strong"
          : "border-field border-border-control bg-bg-surface"
      }`}
    >
      <View
        className={`h-chip w-chip items-center justify-center rounded-pill ${look.chip}`}
        aria-hidden
      >
        <Icon name={look.icon} color={look.color} size={28} />
      </View>
      <Text variant="heading" color="ink" className="flex-1">
        {label}
      </Text>
      {chosen ? (
        <View
          testID="outcome-tick"
          className="h-8 w-8 items-center justify-center rounded-pill bg-primary"
          aria-hidden
        >
          <Icon name="check" color="on-primary" size={20} />
        </View>
      ) : null}
    </PressIn>
  );
}
