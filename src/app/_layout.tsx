import "../global.css";

import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useState } from "react";

import { DbProvider } from "@/db/provider";
import { ProfileProvider, useProfile } from "@/features/profile/ProfileProvider";
import { fonts } from "@/ui/fonts";
import { Splash } from "@/ui/Splash";
import { ThemeProvider, useTheme } from "@/ui/theme";

/** Long enough to see the splash, even when everything loads at once. */
const SPLASH_MS = 1500;

// The phone's own splash stays up until ours can take over.
SplashScreen.preventAutoHideAsync();

function Screens() {
  const { colors } = useTheme();
  const started = useProfile().ownerId !== null;
  return (
    <Stack
      screenOptions={{
        // Screens draw their own top bar, so the built-in header is off.
        headerShown: false,
        contentStyle: { backgroundColor: colors["bg-screen"] },
      }}
    >
      <Stack.Protected guard={started} redirectTo="/welcome">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="responsibility" />
      </Stack.Protected>
      <Stack.Protected guard={!started} redirectTo="/">
        <Stack.Screen name="welcome" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fonts);
  const [dbSettled, setDbSettled] = useState(false);
  const onDbSettled = useCallback(() => setDbSettled(true), []);

  // If a font is missing, the phone's own font is better than no app.
  const fontsSettled = fontsLoaded || fontError !== null;
  const [seen, setSeen] = useState(false);
  const ready = fontsSettled && dbSettled && seen;

  useEffect(() => {
    SplashScreen.hide();
    const timer = setTimeout(() => setSeen(true), SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <ThemeProvider>
      <DbProvider onSettled={onDbSettled}>
        {fontsSettled ? (
          <ProfileProvider>
            <Screens />
          </ProfileProvider>
        ) : null}
      </DbProvider>
      {ready ? null : <Splash />}
    </ThemeProvider>
  );
}
