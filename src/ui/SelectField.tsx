import { useState } from "react";
import { Pressable, View } from "react-native";

import { SMOOTH } from "./corners";
import { haptic } from "./feedback";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

type Props = {
  label: string;
  optional: string;
  icon: IconName;
  placeholder: string;
  options: readonly string[];
  value: string | null;
  onChange: (value: string | null) => void;
};

/** A field that opens its choices underneath. Choosing the same one clears it. */
export function SelectField({
  label,
  optional,
  icon,
  placeholder,
  options,
  value,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <View className="mb-2 flex-row flex-wrap gap-1 px-1" aria-hidden>
        <Text variant="label" color="ink">
          {label}
        </Text>
        <Text variant="label" color="text-subtle">
          {optional}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value ?? placeholder}`}
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        style={SMOOTH}
        className="min-h-field flex-row items-center gap-4 rounded-md border border-border-control bg-bg-surface px-5 py-3 active:bg-primary-tint"
      >
        <Icon name={icon} size={30} />
        <Text
          variant="body-lg"
          color={value ? "text" : "text-subtle"}
          className="flex-1"
        >
          {value ?? placeholder}
        </Text>
        <Icon name="chevron-down" />
      </Pressable>
      {open ? (
        <View
          style={SMOOTH}
          className="mt-2 rounded-md border border-border-subtle bg-bg-surface"
        >
          {options.map((option) => {
            const chosen = option === value;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={option}
                aria-checked={chosen}
                onPress={() => {
                  haptic("select");
                  onChange(chosen ? null : option);
                  setOpen(false);
                }}
                className="min-h-touch flex-row items-center justify-between px-5 py-2 active:bg-primary-tint"
              >
                <Text variant="body-lg">{option}</Text>
                {chosen ? <Icon name="check" color="primary-text" /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
