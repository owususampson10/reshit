import "../global.css";

import { Stack } from "expo-router";

import { DbProvider } from "@/db/provider";

export default function RootLayout() {
  return (
    <DbProvider>
      {/* Screens draw their own top bar, so the built-in header is off. */}
      <Stack screenOptions={{ headerShown: false }} />
    </DbProvider>
  );
}
