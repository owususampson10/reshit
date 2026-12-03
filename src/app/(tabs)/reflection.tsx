import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { lastSevenDays } from "@/features/reflection/week";
import { strings } from "@/strings/en";
import { Art } from "@/ui/Art";
import { Banner } from "@/ui/Banner";
import { Button } from "@/ui/Button";
import { SMOOTH } from "@/ui/corners";
import { Decorative } from "@/ui/Decorative";
import { Icon, type IconName } from "@/ui/Icon";
import { Panel } from "@/ui/Panel";
import { TabScreen } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";
import { WeekChart } from "@/ui/WeekChart";

// Traced from 10_Reflection.png.
const LILAC =
  "M0 34C0 12 14 0 36 0H196C214 0 214 18 206 36C190 64 172 82 192 102C212 112 244 100 258 116C272 132 262 163 236 163H32C12 163 0 148 0 130Z";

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
      <Text variant="heading" color="ink">
        {count}
      </Text>
      <Text variant="body-lg" color="ink" className="flex-1">
        {words}
      </Text>
    </View>
  );
}

// Task 22 fills in the real counts. Nothing can be started yet, so all are zero.
const COUNTS = { starts: 0, finished: 0, unprompted: 0 };

export default function Reflection() {
  const { colors } = useTheme();
  const days = lastSevenDays(new Date()).map((label) => ({ label, value: 0 }));
  const t = strings.reflection;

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
        <View className="w-lilac gap-1 py-4 pl-6">
          <Text heading variant="display-title" color="ink">
            {t.title}
          </Text>
          <Text color="ink">{t.body}</Text>
        </View>
      </View>
      <View className="gap-2 px-1 pt-5">
        <Panel className="px-2 py-3">
          <WeekChart
            days={days}
            summary={t.chart(
              days.map((d) => `${d.label} ${d.value}`).join(", "),
            )}
          />
        </Panel>
        <Stat
          icon="check"
          chip="mint"
          count={COUNTS.starts}
          words={t.starts(COUNTS.starts)}
        />
        <Stat
          icon="flag"
          chip="lilac"
          count={COUNTS.finished}
          words={t.finished(COUNTS.finished)}
        />
        <Stat
          icon="bell"
          chip="sun"
          count={COUNTS.unprompted}
          words={t.unprompted(COUNTS.unprompted)}
        />
        <View className="pt-2">
          {/* Task 23 opens Support level, and offers this only after 3 starts. */}
          <Banner
            title={t.support}
            spark
            action={<Button compact label={t.review} onPress={() => {}} />}
          />
        </View>
      </View>
    </TabScreen>
  );
}
