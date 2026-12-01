import { strings } from "@/strings/en";
import { Illustration } from "@/ui/Illustration";
import { TabScreen } from "@/ui/TabScreen";
import { Text } from "@/ui/Text";

// Task 22 shows the real week here.
export default function Reflection() {
  return (
    <TabScreen>
      <Illustration name="cosy" height={200} />
      <Text heading variant="display-title" color="ink">
        {strings.tabs.reflection}
      </Text>
      <Text variant="body-lg" color="text-muted">
        {strings.reflection.empty}
      </Text>
    </TabScreen>
  );
}
