import { useRouter } from "expo-router";
import { View } from "react-native";

import { strings } from "@/strings/en";
import { Button } from "@/ui/Button";
import { Illustration } from "@/ui/Illustration";
import { TabScreen } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";

// Task 13 shows the current responsibility here.
export default function Now() {
  const router = useRouter();
  return (
    <TabScreen
      footer={
        <Button
          label={strings.now.add}
          onPress={() => router.push("/responsibility")}
        />
      }
    >
      <Illustration name="rest" height={200} />
      <View className="gap-2">
        <Text heading variant="display-title" color="ink">
          {strings.now.emptyTitle}
        </Text>
        <Text variant="body-lg" color="text-muted">
          {strings.now.emptyBody}
        </Text>
      </View>
    </TabScreen>
  );
}
