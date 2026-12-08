import { act, render, screen } from "@testing-library/react-native";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text as NativeText } from "react-native";

import { Text } from "../Text";
import { TextSizeProvider, textSizeSteps, useScreen, useTextSize } from "../textSize";
import { type } from "../tokens";

const mockWindow = jest.fn();
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow(),
}));
const phone = (fontScale: number) =>
  mockWindow.mockReturnValue({ width: 404, height: 875, scale: 3, fontScale });

// The fake store in __mocks__/expo-sqlite/kv-store.ts.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { store } = require("expo-sqlite/kv-store");

// What the probe last saw, kept after render as a test's handle.
const seen: { current: ReturnType<typeof useTextSize> | null } = { current: null };
function Probe() {
  const size = useTextSize();
  useEffect(() => {
    seen.current = size;
  });
  const { fontScale } = useScreen();
  return (
    <>
      <NativeText testID="scale">{String(fontScale)}</NativeText>
      <Text testID="body">Body</Text>
      <Text testID="capped" maxFontSizeMultiplier={1.2}>
        Capped
      </Text>
      <Text testID="title" variant="display-title">
        What happened?
      </Text>
      <Text testID="lead" variant="body-lg">
        Lead
      </Text>
      <Pressable accessibilityRole="button" onPress={() => size.choose(null)}>
        <NativeText>phone</NativeText>
      </Pressable>
    </>
  );
}
const show = () =>
  render(
    <TextSizeProvider>
      <Probe />
    </TextSizeProvider>,
  );
const scale = () => Number(screen.getByTestId("scale").props.children);
const style = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) ?? {};

beforeEach(() => phone(1.3));

describe("text size", () => {
  test("follows the phone by default: the phone scales the text", async () => {
    await show();
    expect(seen.current!.chosen).toBeNull();
    expect(scale()).toBe(1.3);
    expect(style("body").fontSize).toBeUndefined();
    expect(screen.getByTestId("body").props.allowFontScaling).not.toBe(false);
  });

  test("a chosen size sets every text's size itself, and the layout knows", async () => {
    await show();
    await act(async () => seen.current!.choose(1.5));
    expect(scale()).toBe(1.5);
    expect(style("body")).toMatchObject({
      fontSize: type.body.fontSize * 1.5,
      lineHeight: type.body.lineHeight * 1.5,
    });
    expect(screen.getByTestId("body").props.allowFontScaling).toBe(false);
  });

  test("a cap a screen set still holds", async () => {
    await show();
    await act(async () => seen.current!.choose(1.5));
    expect(style("capped").fontSize).toBe(type.body.fontSize * 1.2);
  });

  // Task 26: at 200% on a 360-wide phone, a doubled title broke words in two
  // ("happene/d?"). Big type grows only to BIG_TEXT_MAX, as iOS's own large
  // titles grow less than body text. Smaller type still grows in full.
  test("big type stops growing at 48, smaller type still doubles", async () => {
    await show();
    await act(async () => seen.current!.choose(2));
    expect(style("title").fontSize).toBe(48);
    expect(style("title").lineHeight).toBeCloseTo((48 * type["display-title"].lineHeight) / type["display-title"].fontSize);
    expect(style("lead").fontSize).toBe(type["body-lg"].fontSize * 2);
    expect(style("body").fontSize).toBe(type.body.fontSize * 2);
  });

  test("following the phone, big type gets the same limit", async () => {
    phone(3.1);
    await show();
    expect(screen.getByTestId("title").props.maxFontSizeMultiplier).toBeCloseTo(48 / type["display-title"].fontSize);
    expect(screen.getByTestId("body").props.maxFontSizeMultiplier).toBeUndefined();
  });

  test("the choice survives a restart", async () => {
    const first = await show();
    await act(async () => seen.current!.choose(1.75));
    await first.unmount();
    await show();
    expect(seen.current!.chosen).toBe(1.75);
    expect(scale()).toBe(1.75);
  });

  test("going back to the phone's size forgets the choice", async () => {
    await show();
    await act(async () => seen.current!.choose(0.9));
    await act(async () => seen.current!.choose(null));
    expect(scale()).toBe(1.3);
    expect(store.values.has("textScale")).toBe(false);
  });

  test.each(["huge", "0", "-1", "99", ""])("a saved %p is ignored: it follows the phone", async (saved) => {
    store.values.set("textScale", saved);
    await show();
    expect(seen.current!.chosen).toBeNull();
    expect(scale()).toBe(1.3);
  });

  test("without the provider, text follows the phone", async () => {
    await render(<Text testID="body">Body</Text>);
    expect(style("body").fontSize).toBeUndefined();
  });
});

describe("the steps", () => {
  test("go from smaller than normal up to large accessibility sizes", () => {
    const steps = textSizeSteps(1);
    expect(steps[0]).toBeLessThan(1);
    expect(steps).toContain(1);
    expect(steps.at(-1)).toBeGreaterThanOrEqual(2);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
  });

  test("normal is the middle stop, as in the picture", () => {
    const steps = textSizeSteps(1);
    expect(steps.indexOf(1)).toBe((steps.length - 1) / 2);
  });

  test("never stop below the phone's own size", () => {
    expect(textSizeSteps(3.1).at(-1)).toBe(3.1);
    expect(textSizeSteps(1.3)).toContain(1.3);
  });
});
