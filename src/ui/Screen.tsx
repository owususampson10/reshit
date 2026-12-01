import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

const ALL_EDGES: Edge[] = ["top", "right", "bottom", "left"];
const FILL = { flex: 1 };

type Props = {
  children: ReactNode;
  /** The top bar. Stays in place while the content scrolls. */
  top?: ReactNode;
  /** The button stack. Scrolls with the content, so large text can't trap it. */
  footer?: ReactNode;
  /** Pictures and panels that reach the edges set their own margins. */
  bleed?: boolean;
  /** Tab screens leave out "bottom", because the tab bar covers it. */
  edges?: Edge[];
};

export function Screen({
  children,
  top,
  footer,
  bleed = false,
  edges = ALL_EDGES,
}: Props) {
  return (
    // NativeWind classes don't reach these two, so they use a style.
    <SafeAreaView style={FILL} edges={edges}>
      {/* Both platforms need this: Android no longer makes room by itself. */}
      <KeyboardAvoidingView style={FILL} behavior="padding">
        {top}
        <ScrollView
          testID="screen-scroll"
          className="flex-1"
          contentContainerClassName={
            bleed ? "grow pb-2" : "grow gap-6 px-2 pb-4 pt-4"
          }
          keyboardShouldPersistTaps="handled"
        >
          {children}
          {footer ? (
            <View className={`mt-auto gap-2 pt-4 ${bleed ? "px-2" : ""}`}>{footer}</View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
