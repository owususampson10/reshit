import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useWindowDimensions } from "react-native";

import { readPref, writePref } from "@/device/prefs";

import { type, type TypeName } from "./tokens";

/**
 * The sizes the Settings slider stops at, as a share of normal. Normal is
 * the middle stop, where 12_Settings.png shows the thumb.
 */
const STEPS = [0.8, 0.85, 0.9, 0.95, 1, 1.25, 1.5, 1.75, 2];
/** Anything saved outside this is a broken value, not a choice. */
const LOWEST = 0.8;
const HIGHEST = 3.5;

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * The slider's stops. They always include the phone's own size, so
 * "follows the phone" has an exact place, and never end below it: the
 * brief says accessibility support is never taken away.
 */
export function textSizeSteps(phone: number): number[] {
  return [...new Set([...STEPS, round(phone)])].sort((a, b) => a - b);
}

function savedChoice(): number | null {
  const saved = Number(readPref("textScale") ?? NaN);
  return Number.isFinite(saved) && saved >= LOWEST && saved <= HIGHEST ? saved : null;
}

type TextSize = {
  /** The phone's own text size. */
  phone: number;
  /** The user's own size, or null to follow the phone (the default). */
  chosen: number | null;
  /** What the app uses: the choice, or the phone's. */
  scale: number;
  choose: (size: number | null) => void;
};

const TextSizeContext = createContext<Omit<TextSize, "phone" | "scale"> | null>(null);

export function TextSizeProvider({ children }: { children: ReactNode }) {
  const [chosen, setChosen] = useState<number | null>(savedChoice);
  const choose = useCallback((size: number | null) => {
    setChosen(size);
    writePref("textScale", size === null ? null : String(size));
  }, []);
  const value = useMemo(() => ({ chosen, choose }), [chosen, choose]);
  return <TextSizeContext value={value}>{children}</TextSizeContext>;
}

const following = { chosen: null, choose: () => {} };

export function useTextSize(): TextSize {
  const { fontScale } = useWindowDimensions();
  const { chosen, choose } = useContext(TextSizeContext) ?? following;
  return { phone: fontScale, chosen, scale: chosen ?? fontScale, choose };
}

/**
 * useWindowDimensions, with the text size the app really uses. Every layout
 * choice that depends on text size (hiding art, one or two columns) reads it
 * here, so a size chosen in Settings counts like the phone's own.
 */
export function useScreen() {
  const window = useWindowDimensions();
  const { scale } = useTextSize();
  return { ...window, fontScale: scale };
}

/**
 * For a chosen size: the text style at that size, and the phone's own
 * scaling turned off so it isn't applied twice. Null while following the
 * phone. A cap a screen set (maxFontSizeMultiplier) still holds.
 */
export function useChosenTextStyle(
  variant: TypeName,
  cap?: number,
): { fontSize: number; lineHeight?: number } | null {
  const { chosen } = useContext(TextSizeContext) ?? following;
  if (chosen === null) return null;
  const size = cap && cap >= 1 ? Math.min(chosen, cap) : chosen;
  const token = type[variant];
  return { fontSize: token.fontSize * size, lineHeight: token.lineHeight * size };
}
