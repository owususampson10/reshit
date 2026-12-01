import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { Decorative } from "./Decorative";
import { Text } from "./Text";
import { useTheme } from "./theme";

export type Day = { label: string; value: number };

const WIDTH = 380;
const HEIGHT = 86;
const TOP = 12;
const BOTTOM = 66;
const SIDE = 26;

/** Real counts for each of the last seven days. */
export function WeekChart({ days, summary }: { days: Day[]; summary: string }) {
  const { colors } = useTheme();
  const most = Math.max(1, ...days.map((d) => d.value));
  const points = days.map((day, i) => ({
    x: SIDE + (i * (WIDTH - 2 * SIDE)) / (days.length - 1),
    y: BOTTOM - (day.value / most) * (BOTTOM - TOP),
  }));
  const line = points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join("");
  const area = `${line}L${points[points.length - 1].x} ${HEIGHT}L${points[0].x} ${HEIGHT}Z`;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary}>
      <Decorative>
        <View style={{ aspectRatio: WIDTH / HEIGHT }}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
            <Path d={area} fill={colors["primary-tint"]} />
            <Path
              d={line}
              fill="none"
              stroke={colors["chart-line"]}
              strokeWidth={2.5}
            />
            {points.map((p, i) => (
              <Circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={5}
                fill={colors["bg-surface"]}
                stroke={colors["chart-line"]}
                strokeWidth={2.5}
              />
            ))}
          </Svg>
        </View>
      </Decorative>
      <View className="flex-row justify-between px-2" aria-hidden>
        {days.map((day, i) => (
          <Text
            key={i}
            variant="tab"
            color="text-muted"
            maxFontSizeMultiplier={1.2}
          >
            {day.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
