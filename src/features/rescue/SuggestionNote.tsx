import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, View, type HostInstance } from "react-native";

import type { SuggestionId } from "@/domain/barriers";
import { dismissSuggestion, suggestionShown, type Ctx } from "@/domain/usecases";
import { strings } from "@/strings/en";
import { Button } from "@/ui/Button";
import { Text } from "@/ui/Text";

type Props = {
  ctx: Ctx;
  episodeId: string;
  /** Wording for the suggestions this screen can show. */
  wording: Partial<Record<SuggestionId, string>>;
  /** "hint" is the smaller, quieter text under a field. */
  look?: "note" | "hint";
};

/** The barrier rule's idea for this episode. A repeat can be swapped back. */
export function SuggestionNote({ ctx, episodeId, wording, look = "note" }: Props) {
  const [shown, setShown] = useState(() => suggestionShown(ctx, { episodeId }));
  const text = shown ? wording[shown.id] : undefined;
  const textRef = useRef<HostInstance>(null);
  const swapped = useRef(false);

  // The pressed link disappears, so screen-reader focus moves to the new idea,
  // which also reads it out.
  useEffect(() => {
    if (!swapped.current || !textRef.current) return;
    swapped.current = false;
    AccessibilityInfo.sendAccessibilityEvent(textRef.current, "focus");
  }, [shown]);

  if (!shown || !text) return null;

  function dismiss() {
    try {
      const result = dismissSuggestion(ctx, { episodeId });
      if (!result.ok) throw new Error(result.error);
      swapped.current = true;
      setShown(suggestionShown(ctx, { episodeId }));
    } catch (cause) {
      if (__DEV__) console.error("Suggestion didn't change", cause);
      AccessibilityInfo.announceForAccessibility(strings.common.notSaved);
    }
  }

  return (
    <View className="gap-1">
      <View ref={textRef} accessible>
        <Text
          variant={look === "hint" ? "caption" : "body-lg"}
          color={look === "hint" ? "text-subtle" : "ink"}
        >
          {text}
        </Text>
      </View>
      {shown.canDismiss ? (
        <View className="items-start">
          <Button kind="link" label={strings.suggestion.usual} onPress={dismiss} />
        </View>
      ) : null}
    </View>
  );
}
