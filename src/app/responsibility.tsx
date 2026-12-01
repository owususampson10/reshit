import { useRouter } from "expo-router";

import { strings } from "@/strings/en";
import { Illustration } from "@/ui/Illustration";
import { Screen } from "@/ui/Screen";
import { TopBar } from "@/ui/TopBar";

// Task 13 adds the form.
export default function Responsibility() {
  const router = useRouter();

  function goBack() {
    // Opened from a link, there is nothing to go back to.
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  return (
    <Screen top={<TopBar title={strings.responsibility.title} onBack={goBack} />}>
      <Illustration name="writing" height={180} />
    </Screen>
  );
}
