import "../global.css";

import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useState } from "react";

import { DbProvider } from "@/db/provider";
import { useReminders } from "@/features/cue/reminders";
import {
  ProfileProvider,
  useProfile,
} from "@/features/profile/ProfileProvider";
import { useCtx } from "@/features/profile/useCtx";
import { fonts } from "@/ui/fonts";
import { Splash } from "@/ui/Splash";
import { SPLASH_MS } from "@/ui/splash-time";
import { TextSizeProvider } from "@/ui/textSize";
import { ThemeProvider, useTheme } from "@/ui/theme";
import { TransitionProvider } from "@/ui/Transition";

// The phone's own splash stays up until ours can take over.
SplashScreen.preventAutoHideAsync();

function Screens() {
  const { colors } = useTheme();
  const started = useProfile().ownerId !== null;
  useReminders(useCtx());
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
        <Stack.Screen name="barrier" />
        <Stack.Screen name="rest" />
        <Stack.Screen name="blocked" />
        <Stack.Screen name="first-action" />
        <Stack.Screen name="action" />
        <Stack.Screen name="cue" />
        <Stack.Screen name="outcome" />
        <Stack.Screen name="support" />
        <Stack.Screen name="quiet-hours" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="help" />
        <Stack.Screen name="licences" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="export" />
        <Stack.Screen name="delete" />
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
      <TextSizeProvider>
        <TransitionProvider>
          <DbProvider onSettled={onDbSettled}>
            {fontsSettled ? (
              <ProfileProvider>
                <Screens />
              </ProfileProvider>
            ) : null}
          </DbProvider>
          {ready ? null : <Splash />}
        </TransitionProvider>
      </TextSizeProvider>
    </ThemeProvider>
  );
}
