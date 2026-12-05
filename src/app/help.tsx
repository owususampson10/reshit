import { router } from "expo-router";
import { View } from "react-native";

import { strings } from "@/strings/en";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { TopBar } from "@/ui/TopBar";

const t = strings.help;

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace("/settings");
}

/** The brief's FAQ. No picture: it follows Support level's layout. */
export default function Help() {
  return (
    <Screen bleed top={<TopBar onBack={leave} title={t.bar} />}>
      <View className="gap-1 px-6 pt-4">
        <Text heading variant="display-title" color="ink">
          {t.title}
        </Text>
        <Text variant="subtitle-lg" color="text">
          {t.subtitle}
        </Text>
      </View>
      <View className="gap-6 px-6 pb-8 pt-6">
        {t.faq.map(({ q, a }) => (
          <View key={q} className="gap-1">
            <Text heading variant="heading" color="ink">
              {q}
            </Text>
            <Text selectable variant="body" color="text">
              {a}
            </Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}
