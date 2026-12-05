import { StatusBar } from "expo-status-bar";
import { vars } from "nativewind";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Appearance, Platform, useColorScheme, View } from "react-native";

import { readPref, writePref } from "@/device/prefs";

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

const PREFERENCES: readonly ThemePreference[] = ["light", "dark", "system"];

/** The saved choice, or Light: the app opens in Light, as in the design. */
function savedPreference(): ThemePreference {
  const saved = readPref("theme");
  return PREFERENCES.find((p) => p === saved) ?? "light";
}

/** Gives every colour class its value, and keeps the user's choice. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setChosen] = useState<ThemePreference>(savedPreference);
  const setPreference = useCallback((next: ThemePreference) => {
    setChosen(next);
    writePref("theme", next);
  }, []);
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
    [theme, preference, setPreference],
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
