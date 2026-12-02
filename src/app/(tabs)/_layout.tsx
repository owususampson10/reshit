import { Tabs } from "expo-router/js-tabs";

import { strings } from "@/strings/en";
import { TabBar } from "@/ui/TabBar";
import { useTheme } from "@/ui/theme";
import { useReduceMotion } from "@/ui/useReduceMotion";

export default function TabsLayout() {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // The old screen fades out as the new one fades in.
        animation: reduce ? "none" : "fade",
        sceneStyle: { backgroundColor: colors["bg-screen"] },
      }}
    >
      <Tabs.Screen name="index" options={{ title: strings.tabs.now }} />
      <Tabs.Screen
        name="reflection"
        options={{ title: strings.tabs.reflection }}
      />
      <Tabs.Screen name="settings" options={{ title: strings.tabs.settings }} />
    </Tabs>
  );
}
