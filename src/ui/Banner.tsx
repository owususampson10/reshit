import type { ReactNode } from "react";
import { View } from "react-native";

import { SMOOTH } from "./corners";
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
  /** A larger title, for a banner with no body (Resume, as measured from its picture). */
  large?: boolean;
};

export function Banner({ title, body, tone = "calm", spark, action, large }: Props) {
  return (
    <View style={SMOOTH} className={`gap-3 rounded-lg py-5 ${large ? "px-8" : "px-6"} ${TONES[tone]}`}>
      <View className="flex-row items-start gap-2">
        <View className="flex-1 gap-1">
          <Text heading variant={large ? "banner-title" : "heading"} color="ink">
            {title}
          </Text>
          {body ? <Text variant="tagline" color="ink">
              {body}
            </Text> : null}
        </View>
        {spark ? <Spark size={40} /> : null}
      </View>
      {action}
    </View>
  );
}
