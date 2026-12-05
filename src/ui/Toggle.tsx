import { Switch } from "react-native";

import { useTheme } from "./theme";

type Props = {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  /** Read after the label, e.g. why it stayed off. */
  hint?: string;
  disabled?: boolean;
};

/**
 * The phone's own switch, so it feels at home on iPhone and Android.
 * Off, `track` alone was 1.58:1 on the screen; `border-control` is 3:1 or
 * more on every background in both themes. On iOS it is the outline round
 * the light fill, on Android the track itself.
 */
export function Toggle({ label, on, onChange, hint, disabled }: Props) {
  const { colors } = useTheme();
  return (
    <Switch
      accessibilityLabel={label}
      accessibilityHint={hint}
      value={on}
      disabled={disabled}
      onValueChange={onChange}
      trackColor={{ false: colors["border-control"], true: colors.primary }}
      thumbColor={colors["on-primary"]}
      ios_backgroundColor={colors.track}
    />
  );
}
