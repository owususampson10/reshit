import { router } from "expo-router";
import { Platform, View } from "react-native";

import { consentGiven } from "@/domain/privacy";
import { useCtx } from "@/features/profile/useCtx";
import { backToSettings } from "@/features/settings/leave";
import { strings } from "@/strings/en";
import { Answers } from "@/ui/Answers";
import { Button } from "@/ui/Button";
import { PageHeading } from "@/ui/PageHeading";
import { Panel } from "@/ui/Panel";
import { Screen } from "@/ui/Screen";
import { Text } from "@/ui/Text";
import { TopBar } from "@/ui/TopBar";

const t = strings.privacy;

const BACKUP =
  Platform.OS === "ios"
    ? t.backup.ios
    : Platform.OS === "android"
      ? t.backup.android
      : t.backup.web;

/**
 * What the app keeps and where. No picture: it follows Help's layout. The
 * consent rows read the database, so they say what is really stored.
 */
export default function Privacy() {
  const ctx = useCtx();
  const consents = [
    { label: t.analytics, on: ctx ? consentGiven(ctx, "analytics") : false },
    { label: t.sync, on: ctx ? consentGiven(ctx, "sync") : false },
  ];

  return (
    <Screen bleed top={<TopBar onBack={backToSettings} title={t.bar} />}>
      <PageHeading title={t.title} subtitle={t.subtitle} />
      <View className="gap-6 px-6 pt-6">
        <Answers items={t.sections} />
        <View className="gap-2">
          <Text heading variant="heading" color="ink">
            {t.consentTitle}
          </Text>
          <Panel>
            {consents.map(({ label, on }, i) => (
              <View
                key={label}
                accessible
                accessibilityLabel={`${label}, ${on ? t.on : t.off}`}
                className={`min-h-row flex-row flex-wrap items-center justify-between gap-2 px-5 py-2 ${i === 0 ? "border-b border-border-subtle" : ""}`}
              >
                <Text variant="label" color="ink">
                  {label}
                </Text>
                <Text variant="label" color="text-subtle">
                  {on ? t.on : t.off}
                </Text>
              </View>
            ))}
          </Panel>
          <Text selectable variant="body" color="text">
            {t.consentDetail}
          </Text>
        </View>
        <Answers items={[{ q: t.backupTitle, a: BACKUP }, { q: t.yoursTitle, a: t.yours }]} />
      </View>
      <View className="gap-1 px-4 pb-8 pt-2">
        <Button
          kind="link"
          chevron
          label={strings.settings.export}
          onPress={() => router.push("/export")}
        />
        <Button
          kind="link"
          chevron
          label={strings.settings.delete}
          onPress={() => router.push("/delete")}
        />
      </View>
    </Screen>
  );
}
