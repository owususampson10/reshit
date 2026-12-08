import { router } from "expo-router";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { useWeek } from "@/features/reflection/useWeek";
import { useSupport } from "@/features/support/useSupport";
import { dayName } from "@/features/reflection/week";
import type { WeekSummary } from "@/domain/reflection";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Banner } from "@/ui/Banner";
import { Button } from "@/ui/Button";
import { SMOOTH } from "@/ui/corners";
import { Decorative } from "@/ui/Decorative";
import { Icon, type IconName } from "@/ui/Icon";
import { Panel } from "@/ui/Panel";
import { useDesignScale } from "@/ui/scale";
import { useScreen } from "@/ui/textSize";
import { TabScreen } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";
import { WeekChart } from "@/ui/WeekChart";

// Traced from 10_Reflection.png: the curve dips in beside the title and
// bulges out to full width above the line under it. In design px; 166 tall
// ends level with the picture beside it, as in the design.
const CARD_HEIGHT = 166;
/**
 * With bigger text the card grows and the words get longer. The curve dips to
 * 75% of the card's width (the card is 66% of the screen), so the words wrap
 * before 75% x 66% of the screen, leaving a gap.
 */
const CLEAR_OF_CURVE = "17%";
/**
 * The line under the title wraps before "and", as in the picture. Wide enough
 * for "...your progress", too narrow for "...progress and", whether the phone
 * draws Nunito a little wider (Chrome) or narrower (iPhone). Design px.
 */
const BODY_WIDTH = 232;
const LILAC =
  "M0 34C0 12 14 0 36 0H196C214 0 222 14 216 34C210 54 198 74 200 86C203 98 220 101 244 101C262 101 266 116 266 132C266 152 256 163 236 163H32C12 163 0 148 0 130Z";

const CHIPS = {
  mint: "bg-mint",
  lilac: "bg-lilac-strong",
  sun: "bg-sun-soft",
};

function Stat({
  icon,
  chip,
  count,
  words,
}: {
  icon: IconName;
  chip: keyof typeof CHIPS;
  count: number;
  words: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${count} ${words}`}
      style={SMOOTH}
      className="min-h-stat flex-row items-center gap-4 rounded-md border border-border-subtle bg-bg-surface px-4 py-1"
    >
      <View style={SMOOTH} className={`rounded-sm px-4 py-2 ${CHIPS[chip]}`}>
        <Icon name={icon} size={26} />
      </View>
      <Text variant="heading" color="ink" style={{ fontVariant: ["tabular-nums"] }}>
        {count}
      </Text>
      <Text variant="body-lg" color="ink" className="flex-1">
        {words}
      </Text>
    </View>
  );
}

const EMPTY: WeekSummary = { days: [], starts: 0, finished: 0, withoutReminder: 0, noOutcome: 0 };

export default function Reflection() {
  const { colors } = useTheme();
  const scale = useDesignScale();
  const { fontScale } = useScreen();
  const [state, retry] = useWeek();
  const [support] = useSupport();
  const t = strings.reflection;
  const week = state.kind === "ready" ? state.week : EMPTY;
  const days = week.days.map((d) => ({ label: dayName(d.day), value: d.starts }));

  return (
    <TabScreen art={<Art name="reflection" />} artTop={46} panelTop={106}>
      <View>
        <Decorative className="absolute inset-0 right-auto w-lilac">
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 266 163"
            preserveAspectRatio="none"
          >
            <Path d={LILAC} fill={colors.lilac} />
          </Svg>
        </Decorative>
        {/* As tall as the picture beside it, so their bottoms line up, and
            the words scale with both, so they stay inside the curved edge on
            any phone width. pr keeps a gap from that edge. With bigger text
            the card grows past the picture; the words still stay inside. */}
        <View
          testID="reflection-card"
          className="w-lilac justify-center gap-1 py-3 pl-6 pr-3"
          style={
            fontScale > 1
              ? { minHeight: CARD_HEIGHT * scale, paddingRight: CLEAR_OF_CURVE }
              : // No paddingRight key here: on iPhone an undefined one wiped out pr-3.
                { minHeight: CARD_HEIGHT * scale }
          }
        >
          <Text heading variant="display-title" color="ink" scaleBy={scale}>
            {t.title}
          </Text>
          <Text color="ink" scaleBy={scale} style={{ maxWidth: BODY_WIDTH * scale }}>
            {t.body}
          </Text>
        </View>
      </View>
      <View className="gap-2 px-1 pt-5">
        {state.kind === "error" ? (
          <Panel className="gap-3 px-6 py-5">
            <Text selectable variant="body-lg" color="ink" accessibilityLiveRegion="polite">
              {t.notLoaded}
            </Text>
            <Button kind="secondary" label={strings.common.tryAgain} onPress={retry} />
          </Panel>
        ) : (
          <>
            <Panel className="gap-3 px-2 py-3">
              {days.length ? (
                <WeekChart
                  days={days}
                  summary={t.chart(days.map((d) => `${d.label} ${d.value}`).join(", "))}
                />
              ) : null}
              {week.starts === 0 && week.finished === 0 ? (
                <Text variant="body" color="text-muted" className="px-3 text-center">
                  {t.empty}
                </Text>
              ) : null}
            </Panel>
            <Stat icon="check" chip="mint" count={week.starts} words={t.starts(week.starts)} />
            <Stat icon="flag" chip="lilac" count={week.finished} words={t.finished(week.finished)} />
            <Stat
              icon="bell"
              chip="sun"
              count={week.withoutReminder}
              words={t.unprompted(week.withoutReminder)}
            />
            {/* Not in the picture: shown only when there is one (the rule wins). */}
            {week.noOutcome > 0 ? (
              <Stat icon="clock" chip="mint" count={week.noOutcome} words={t.noOutcome(week.noOutcome)} />
            ) : null}
          </>
        )}
        {/* The one offer of less help (RS11): only once it is due. The
            picture always shows it; the rule wins. */}
        {support.offer ? (
          <View className="pt-2">
            <Banner
              title={support.offer === "light" ? t.support : t.supportPrompts}
              spark
              action={
                <Button
                  compact
                  label={t.review}
                  onPress={() => router.push({ pathname: "/support", params: { offer: "1" } })}
                />
              }
            />
          </View>
        ) : null}
      </View>
    </TabScreen>
  );
}
