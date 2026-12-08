import { View } from "react-native";

import { useExport } from "@/features/privacy/useExport";
import { backToSettings } from "@/features/settings/leave";
import { strings } from "@/strings/en";
import { Answers } from "@/ui/Answers";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Notice";
import { PageHeading } from "@/ui/PageHeading";
import { Screen } from "@/ui/Screen";
import { TopBar } from "@/ui/TopBar";

const t = strings.exportData;

/**
 * A copy of the user's data through the phone's share sheet. It takes one
 * file at a time, so each format has its own button. No picture: it follows
 * Help's layout.
 */
export default function Export() {
  const { share, notice } = useExport();
  return (
    <Screen bleed top={<TopBar onBack={backToSettings} title={t.bar} />}>
      <PageHeading title={t.title} subtitle={t.subtitle} />
      <View className="gap-6 px-6 pt-6">
        <Answers items={t.formats} />
      </View>
      <View className="px-2 pt-4">
        <Notice>{t.leftOut}</Notice>
      </View>
      <View className="gap-3 px-4 pt-6">
        <Button label={t.shareJson} onPress={() => void share("json")} />
        <Button kind="secondary" label={t.shareCsv} onPress={() => void share("csv")} />
      </View>
      {/* Below the buttons, so a note appearing never moves them under a thumb. */}
      <View className="px-2 pb-8 pt-4">
        {notice ? <Notice announce>{notice}</Notice> : null}
      </View>
    </Screen>
  );
}
