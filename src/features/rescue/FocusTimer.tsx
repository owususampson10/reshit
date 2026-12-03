import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Switch, View } from "react-native";

import { strings } from "@/strings/en";
import { SMOOTH } from "@/ui/corners";
import { Icon } from "@/ui/Icon";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";

import { clock, spokenTime, timeLeft, TIMER_MS } from "./timer";

const TICK_MS = 250;

/**
 * Action mode's optional five minutes. It lives only on this screen: nothing
 * is saved, and running out doesn't count as a start.
 */
export function FocusTimer() {
  const { colors } = useTheme();
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const left = endsAt === null ? TIMER_MS : timeLeft(endsAt, now);
  const done = endsAt !== null && left === 0;
  const told = useRef(false);

  useEffect(() => {
    if (endsAt === null || done) return;
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [endsAt, done]);

  useEffect(() => {
    if (done && !told.current) {
      told.current = true;
      AccessibilityInfo.announceForAccessibility(strings.action.timeUp);
    }
  }, [done]);

  function toggle(on: boolean) {
    const start = Date.now();
    told.current = false;
    setNow(start);
    setEndsAt(on ? start + TIMER_MS : null);
  }

  return (
    <View
      style={SMOOTH}
      className="min-h-touch flex-row items-center gap-4 rounded-xl bg-primary-tint-strong py-3 pl-5 pr-4">
      <Icon name="timer" color="ink" size={32} />
      {/* Read on request only: a ticking live region would talk over the work. */}
      <Text
        variant="heading"
        color="ink"
        className="flex-1"
        accessibilityLabel={spokenTime(left)}
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {clock(left)}
      </Text>
      <Switch
        accessibilityLabel={strings.action.timer}
        value={endsAt !== null}
        onValueChange={toggle}
        trackColor={{ false: colors.track, true: colors.primary }}
        thumbColor={colors["on-primary"]}
        ios_backgroundColor={colors.track}
      />
    </View>
  );
}
