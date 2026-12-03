import type { ViewStyle } from "react-native";

/**
 * The iPhone's smooth "squircle" curve for rounded corners. Android and web
 * ignore it, so their corners stay as they are. Not needed on pills.
 */
export const SMOOTH = { borderCurve: "continuous" } as const satisfies ViewStyle;
