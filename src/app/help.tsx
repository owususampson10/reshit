import { View } from "react-native";

import { backToSettings } from "@/features/settings/leave";
import { strings } from "@/strings/en";
import { Answers } from "@/ui/Answers";
import { PageHeading } from "@/ui/PageHeading";
import { Screen } from "@/ui/Screen";
import { TopBar } from "@/ui/TopBar";

const t = strings.help;

/** The brief's FAQ. No picture: it follows Support level's layout. */
export default function Help() {
  return (
    <Screen bleed top={<TopBar onBack={backToSettings} title={t.bar} />}>
      <PageHeading title={t.title} subtitle={t.subtitle} />
      <View className="gap-6 px-6 pb-8 pt-6">
        <Answers items={t.faq} />
      </View>
    </Screen>
  );
}
