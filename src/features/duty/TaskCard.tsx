import type { ReactNode } from "react";
import { View } from "react-native";

import { Art } from "@/ui/Art";
import { Panel } from "@/ui/Panel";
import { HIDE_ART_FROM } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { useScreen } from "@/ui/textSize";

type Props = {
  /** Small words above the title, such as "Your task". */
  caption?: string;
  title: string;
  /** Small words above the body, such as "Next action". */
  label?: string;
  body: string;
  /** Buttons inside the card, under the body. */
  children?: ReactNode;
};

/** The task card of Now and Resume: title with the desk picture, a line, then the step. */
export function TaskCard({ caption, title, label, body, children }: Props) {
  const showArt = useScreen().fontScale < HIDE_ART_FROM;
  return (
    <Panel>
      <View className="min-h-art justify-start">
        {showArt ? (
          <View className="absolute right-0 top-0">
            <Art name="task" />
          </View>
        ) : null}
        <View className="gap-1 px-6 pb-5 pt-6">
          {caption ? (
            <Text variant="caption" color="text-subtle">
              {caption}
            </Text>
          ) : null}
          <Text
            heading
            variant="title"
            color="ink"
            className={showArt ? "max-w-title" : ""}
          >
            {title}
          </Text>
        </View>
      </View>
      <View className="mx-6 border-t border-border-subtle" />
      <View className={`gap-1 px-6 pt-4 ${children ? "" : "pb-5"}`}>
        {label ? (
          <Text variant="caption" color="text-subtle">
            {label}
          </Text>
        ) : null}
        <Text variant="body-lg" color="ink">
          {body}
        </Text>
      </View>
      {children}
    </Panel>
  );
}
