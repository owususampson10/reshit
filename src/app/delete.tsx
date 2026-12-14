import { router } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, View } from "react-native";

import { useDeleteAll } from "@/features/privacy/useDeleteAll";
import { backToSettings } from "@/features/settings/leave";
import { strings } from "@/strings/en";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Notice";
import { PageHeading } from "@/ui/PageHeading";
import { Panel } from "@/ui/Panel";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { TopBar } from "@/ui/TopBar";

const t = strings.deleteData;

/**
 * Delete all data. Asks twice, on the page itself, then wipes everything
 * and returns to Welcome. No picture: it follows Help's layout.
 */
export default function Delete() {
  const { deleteAll, failed } = useDeleteAll();
  const [asking, setAsking] = useState(false);

  return (
    <Screen bleed top={<TopBar onBack={backToSettings} title={t.bar} />}>
      <PageHeading title={t.title} subtitle={t.subtitle} />
      <View className="gap-2 px-6 pt-6">
        <Text selectable variant="body" color="text">
          {t.what}
        </Text>
      </View>
      <View className="items-start px-4 pt-2">
        <Button
          kind="link"
          chevron
          label={t.exportFirst}
          onPress={() => router.push("/export")}
        />
      </View>
      <View className="gap-3 px-4 pb-8 pt-4">
        {asking ? (
          <Panel className="gap-4 p-5">
            <Text heading variant="heading" color="ink">
              {t.confirmTitle}
            </Text>
            <Button kind="danger" label={t.confirm} onPress={deleteAll} />
            <Button kind="link" label={t.keep} onPress={() => setAsking(false)} />
          </Panel>
        ) : (
          <Button
            kind="secondary"
            label={t.delete}
            onPress={() => {
              setAsking(true);
              // The question appears below; say it, so it isn't missed.
              AccessibilityInfo.announceForAccessibility(t.confirmTitle);
            }}
          />
        )}
        {failed ? <Notice announce>{t.failed}</Notice> : null}
      </View>
    </Screen>
  );
}
