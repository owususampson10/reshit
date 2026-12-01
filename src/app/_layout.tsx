import "../global.css";

import { Stack } from "expo-router";

export default function RootLayout() {
  // Screens draw their own top bar, so the built-in header is off.
  return <Stack screenOptions={{ headerShown: false }} />;
}
