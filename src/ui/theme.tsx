import { StatusBar } from "expo-status-bar";
import { vars } from "nativewind";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Appearance, Platform, useColorScheme, View } from "react-native";

import { colors, type ColorName, type ThemeName } from "./tokens";

export type ThemePreference = ThemeName | "system";

type Theme = {
  theme: ThemeName;
  /** For the few places a class can't reach, such as SVG and navigation. */
  colors: Record<ColorName, string>;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<Theme | null>(null);

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("useTheme needs a ThemeProvider above it");
  return theme;
}

const toVars = (theme: ThemeName) =>
  vars(
    Object.fromEntries(
      Object.entries(colors[theme]).map(([name, value]) => [
        `--color-${name}`,
        value,
      ]),
    ),
  );

const themeVars = { light: toVars("light"), dark: toVars("dark") };

/**
 * Gives every colour class its value. Opens in Light, as in the Settings design.
 * Task 24 makes the choice survive a restart.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>("light");
  const followed = system === "dark" ? "dark" : "light";
  const theme = preference === "system" ? followed : preference;

  // Keyboards, alerts and share sheets follow this. Browsers don't have it.
  useEffect(() => {
    if (Platform.OS === "web") return;
    Appearance.setColorScheme(
      preference === "system" ? "unspecified" : preference,
    );
  }, [preference]);

  const value = useMemo(
    () => ({ theme, colors: colors[theme], preference, setPreference }),
    [theme, preference],
  );

  return (
    <ThemeContext value={value}>
      <View className="flex-1 bg-bg-screen" style={themeVars[theme]}>
        <StatusBar style={theme === "dark" ? "light" : "dark"} />
        {children}
      </View>
    </ThemeContext>
  );
}
