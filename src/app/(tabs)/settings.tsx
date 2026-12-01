import { View } from "react-native";

import { strings } from "@/strings/en";
import { Button } from "@/ui/Button";
import { TabScreen } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";

const THEMES = ["light", "dark", "system"] as const;

// Task 24 builds the real settings. The theme is here to check both looks.
export default function Settings() {
  const { setPreference } = useTheme();
  return (
    <TabScreen>
      <Text heading variant="display-title" color="ink">
        {strings.tabs.settings}
      </Text>
      <Text variant="label" color="ink">
        {strings.settings.theme}
      </Text>
      <View className="gap-2">
        {THEMES.map((theme) => (
          <Button
            key={theme}
            kind="secondary"
            label={strings.settings[theme]}
            onPress={() => setPreference(theme)}
          />
        ))}
      </View>
    </TabScreen>
  );
}
