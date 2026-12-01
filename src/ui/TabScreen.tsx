import type { ReactNode } from "react";
import type { Edge } from "react-native-safe-area-context";

import { Wordmark } from "./Logo";
import { Screen } from "./Screen";

// The tab bar covers the bottom.
const EDGES: Edge[] = ["top", "right", "left"];

type Props = { children: ReactNode; footer?: ReactNode };

/** A tab screen: the name and tagline, then the content. */
export function TabScreen({ children, footer }: Props) {
  return (
    <Screen edges={EDGES} footer={footer}>
      <Wordmark tagline />
      {children}
    </Screen>
  );
}
