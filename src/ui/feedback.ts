import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * - select: a choice changed (a barrier, a setting, a category)
 * - tap: something was saved and the flow moves on
 * - success / error: an important save worked, or didn't
 */
export type HapticKind = "select" | "tap" | "success" | "error";

const PLAY: Record<HapticKind, () => Promise<void>> = {
  select: () => Haptics.selectionAsync(),
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  success: () =>
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
};

/**
 * One light buzz for a user's own action, on iPhone only: most Android phones
 * barely buzz, and web can't. Never the only sign that something happened.
 */
export function haptic(kind: HapticKind): void {
  // Platform.OS rather than EXPO_OS, so tests can try each platform.
  if (Platform.OS !== "ios") return;
  PLAY[kind]().catch(() => {
    // Haptics switched off or unavailable: the screen still shows what happened.
  });
}
