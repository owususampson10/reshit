import { strings } from "@/strings/en";
import { Button } from "@/ui/Button";

type Href = "/first-action" | "/first-action?smaller=1";

/** Rest and Blocked's other ways on: both lead to First action. */
export function OnwardButtons({ onPress }: { onPress: (href: Href) => void }) {
  return (
    <>
      <Button
        kind="secondary"
        label={strings.paths.smaller}
        onPress={() => onPress("/first-action?smaller=1")}
      />
      <Button
        kind="secondary"
        label={strings.paths.startAnyway}
        onPress={() => onPress("/first-action")}
      />
    </>
  );
}
