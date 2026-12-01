import { useEffect } from "react";
import { AccessibilityInfo, TextInput, View } from "react-native";

import { Text } from "./Text";

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  helper?: string;
  /** A plain sentence. The user's text is always kept. */
  error?: string;
  multiline?: boolean;
};

export function TextField({
  label,
  value,
  onChangeText,
  helper,
  error,
  multiline = false,
}: Props) {
  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility(error);
  }, [error]);

  const hint = [error, helper].filter(Boolean).join(" ");

  return (
    <View>
      {/* Hidden from screen readers: the field itself says its label. */}
      <View className="mb-2" aria-hidden>
        <Text variant="label" color="ink">
          {label}
        </Text>
      </View>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint || undefined}
        value={value}
        onChangeText={onChangeText}
        // Private words: keep them away from autofill services.
        autoComplete="off"
        importantForAutofill="no"
        multiline={multiline}
        scrollEnabled={!multiline}
        textAlignVertical={multiline ? "top" : "center"}
        className="type-input min-h-field rounded-sm border-field border-border-control bg-bg-surface px-4 py-3 text-text"
      />
      {error ? (
        <View className="mt-helper flex-row items-start gap-2">
          <View
            className="h-5 w-5 items-center justify-center rounded-pill bg-ink"
            aria-hidden
          >
            <View className="h-2 w-0.5 bg-bg-screen" />
            <View className="mt-px h-0.5 w-0.5 bg-bg-screen" />
          </View>
          <Text variant="caption" className="flex-1">
            {error}
          </Text>
        </View>
      ) : null}
      {helper ? (
        <Text variant="caption" color="text-subtle" className="mt-helper">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}
