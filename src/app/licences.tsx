import { router } from "expo-router";
import { View } from "react-native";

import { strings } from "@/strings/en";
import { FONT_LICENCE } from "@/strings/licences";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { TopBar } from "@/ui/TopBar";

/** Back to Help, or Help if opened directly. */
function backToHelp() {
  if (router.canGoBack()) router.back();
  else router.replace("/help");
}

/** The font's licence, word for word, as the SIL Open Font License asks. */
export default function Licences() {
  return (
    <Screen bleed top={<TopBar onBack={backToHelp} title={strings.licences.bar} />}>
      <View className="px-6 pb-8 pt-6">
        <Text selectable variant="caption" color="text">
          {FONT_LICENCE}
        </Text>
      </View>
    </Screen>
  );
}
