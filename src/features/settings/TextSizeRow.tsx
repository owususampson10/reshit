import { Slider } from "@expo/ui/community/slider";
import { Pressable, View } from "react-native";

import { strings } from "@/strings/en";
import { haptic } from "@/ui/feedback";
import { Text } from "@/ui/Text";
import { textSizeSteps, useTextSize } from "@/ui/textSize";
import { useTheme } from "@/ui/theme";

const t = strings.settings;

/**
 * Text size from 12_Settings.png: a small A, the slider, a big A. The
 * phone's own slider (SwiftUI on iPhone, Material on Android). It follows
 * the phone until moved; moving it applies at once, step by step, as the
 * phone's own Larger Text setting does.
 */
export function TextSizeRow() {
  const { colors } = useTheme();
  const { phone, chosen, scale, choose } = useTextSize();
  const steps = textSizeSteps(phone);
  // A choice between stops (from an older version) shows at the nearest one.
  const at = steps.reduce(
    (best, step, i) =>
      Math.abs(step - scale) < Math.abs(steps[best] - scale) ? i : best,
    0,
  );
  const percent = Math.round(scale * 100);

  function move(position: number) {
    const next = steps[Math.round(position)];
    if (next === undefined || next === scale) return;
    haptic("select");
    choose(next);
  }

  return (
    <View className="flex-row items-center pl-5">
      <Text variant="lead" color="ink" aria-hidden>
        Aa
      </Text>
      <View className="ml-5 min-h-row flex-1 gap-1 py-2 pr-4">
        <Text variant="label" color="ink" aria-hidden>
          {t.textSize}
        </Text>
        <View className="flex-row items-center gap-3">
          <Text color="text-muted" aria-hidden>
            A
          </Text>
          <Slider
            testID="text-size"
            style={{ flex: 1 }}
            value={at}
            minimumValue={0}
            maximumValue={steps.length - 1}
            step={1}
            onValueChange={move}
            minimumTrackTintColor={colors.primary}
            maximumTrackTintColor={colors["border-control"]}
            thumbTintColor={colors["on-primary"]}
            accessibilityLabel={t.textSize}
            accessibilityHint={t.textSizeNow(percent, chosen === null)}
          />
          <Text variant="heading" color="text-muted" aria-hidden>
            A
          </Text>
        </View>
        {chosen !== null ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => choose(null)}
            className="min-h-touch justify-center self-start active:opacity-60"
          >
            <Text variant="caption" color="primary-text">
              {t.usePhoneSize}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
