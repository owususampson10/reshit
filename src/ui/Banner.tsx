import type { ReactNode } from "react";
import { View } from "react-native";

import { Spark } from "./Spark";
import { Text } from "./Text";

const TONES = {
  /** Calm status messages. */
  calm: "bg-primary-tint",
  /** The user's own words. */
  words: "bg-lilac",
};

type Props = {
  title: string;
  body?: string;
  tone?: keyof typeof TONES;
  /** Once per screen. */
  spark?: boolean;
  /** At most one button. */
  action?: ReactNode;
};

export function Banner({ title, body, tone = "calm", spark, action }: Props) {
  return (
    <View className={`gap-3 rounded-lg p-5 ${TONES[tone]}`}>
      <View className="flex-row items-start gap-2">
        <View className="flex-1 gap-1">
          <Text heading variant="heading" color="ink">
            {title}
          </Text>
          {body ? <Text variant="body-lg">{body}</Text> : null}
        </View>
        {spark ? <Spark /> : null}
      </View>
      {action}
    </View>
  );
}
