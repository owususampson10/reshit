import { useEffect, type Ref } from "react";
import {
  AccessibilityInfo,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";

import { SMOOTH } from "./corners";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { useChosenTextStyle } from "./textSize";

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  helper?: string;
  /** A plain sentence. The user's text is always kept. */
  error?: string;
  multiline?: boolean;
  /** So a screen can put the cursor here. */
  inputRef?: Ref<TextInputInstance>;
};

export function TextField({
  label,
  value,
  onChangeText,
  helper,
  error,
  multiline = false,
  inputRef,
}: Props) {
  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility(error);
  }, [error]);

  const hint = [error, helper].filter(Boolean).join(" ");
  // type-input has no line height (it shifts text in iOS fields), so only the size.
  const chosen = useChosenTextStyle("body-lg");

  return (
    <View>
      {/* Hidden from screen readers: the field itself says its label. */}
      <View className="mb-2 px-1" aria-hidden>
        <Text variant="label" color="ink">
          {label}
        </Text>
      </View>
      <TextInput
        ref={inputRef}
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
        allowFontScaling={!chosen}
        style={chosen ? [SMOOTH, { fontSize: chosen.fontSize }] : SMOOTH}
        className="type-input min-h-field rounded-md border border-border-control bg-bg-surface px-5 py-3 text-text"
      />
      {error ? (
        <View className="mt-helper flex-row items-start gap-2">
          <Icon name="info" size={20} />
          <Text variant="caption" className="flex-1">
            {error}
          </Text>
        </View>
      ) : null}
      {helper ? (
        <Text variant="caption" color="text-subtle" className="mt-2 px-1">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}
