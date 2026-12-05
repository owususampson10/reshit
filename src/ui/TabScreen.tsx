import type { ReactNode } from "react";
import { View } from "react-native";
import type { Edge } from "react-native-safe-area-context";

import { Wordmark } from "./Logo";
import { Screen } from "./Screen";
import { useDesignScale } from "./scale";
import { useScreen } from "./textSize";

// The tab bar covers the bottom.
const EDGES: Edge[] = ["top", "right", "left"];
/** From here, text needs the space more than the picture does. */
export const HIDE_ART_FROM = 1.5;

type Props = {
  /** Sits top right, behind the panel. */
  art: ReactNode;
  /** How far down the picture starts, in design pixels. */
  artTop?: number;
  /** How far down the panel starts, in design pixels. */
  panelTop: number;
  wordmarkWidth?: number;
  tagline?: "tab" | "now";
  children: ReactNode;
};

/** A tab screen: green name top left, picture top right, panel overlapping it. */
export function TabScreen({
  art,
  artTop = 0,
  panelTop,
  wordmarkWidth = 118,
  tagline = "tab",
  children,
}: Props) {
  const scale = useDesignScale();
  const { fontScale } = useScreen();
  const showArt = fontScale < HIDE_ART_FROM;

  return (
    <Screen edges={EDGES} bleed>
      {showArt ? (
        <View className="absolute right-0" style={{ top: artTop * scale }}>
          {art}
        </View>
      ) : null}
      <View
        className="pl-4"
        style={{ minHeight: showArt ? panelTop * scale : undefined }}
      >
        <Wordmark width={wordmarkWidth * scale} tagline={tagline} />
      </View>
      {children}
    </Screen>
  );
}
