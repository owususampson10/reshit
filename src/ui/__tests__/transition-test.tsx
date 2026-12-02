import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Pressable, Text } from "react-native";

import { FADE_MS } from "../motion";
import { ThemeProvider } from "../theme";
import { TransitionProvider, useTransition } from "../Transition";

const reduceMotion = jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled");

function Probe({ onA, onB }: { onA: () => void; onB?: () => void }) {
  const run = useTransition();
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => run(onA)}>
        <Text>A</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => run(onB ?? onA)}>
        <Text>B</Text>
      </Pressable>
    </>
  );
}

async function show(onA: () => void, onB?: () => void) {
  await render(
    <ThemeProvider>
      <TransitionProvider>
        <Probe onA={onA} onB={onB} />
      </TransitionProvider>
    </ThemeProvider>,
  );
  // Lets the Reduce Motion check finish.
  await act(async () => {});
}
const tap = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const wait = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const veil = () =>
  screen.queryByTestId("transition-veil", { includeHiddenElements: true });

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion.mockResolvedValue(false);
});
afterEach(() => jest.useRealTimers());

test("the change waits until the screen has blurred, then it clears", async () => {
  const change = jest.fn();
  await show(change);
  expect(veil()).toBeNull();

  await tap("A");
  expect(veil()).not.toBeNull();
  expect(change).not.toHaveBeenCalled();

  await wait(FADE_MS + 50);
  expect(change).toHaveBeenCalledTimes(1);

  await wait(FADE_MS * 3);
  expect(veil()).toBeNull();
});

test("the blur is decoration: screen readers skip it and taps aren't blocked", async () => {
  await show(jest.fn());
  await tap("A");
  expect(screen.queryByTestId("transition-veil")).toBeNull();
  expect(veil()).toHaveProp("pointerEvents", "none");
});

test("a quick second tap does only the last thing, once", async () => {
  const a = jest.fn();
  const b = jest.fn();
  await show(a, b);
  await tap("A");
  await tap("B");
  await wait(FADE_MS * 5);
  expect(a).not.toHaveBeenCalled();
  expect(b).toHaveBeenCalledTimes(1);
});

test("a later change blurs again", async () => {
  const a = jest.fn();
  const b = jest.fn();
  await show(a, b);
  await tap("A");
  await wait(FADE_MS * 5);
  await tap("B");
  expect(veil()).not.toBeNull();
  expect(b).not.toHaveBeenCalled();
  await wait(FADE_MS * 5);
  expect(b).toHaveBeenCalledTimes(1);
  expect(a).toHaveBeenCalledTimes(1);
});

test("if the change fails, the blur still clears and nothing crashes", async () => {
  const logged = jest.spyOn(console, "error").mockImplementation(() => {});
  const fails = jest.fn(() => {
    throw new Error("screen crashed");
  });
  await show(fails);
  await tap("A");
  await wait(FADE_MS * 5);
  expect(fails).toHaveBeenCalledTimes(1);
  expect(veil()).toBeNull();
  expect(logged).toHaveBeenCalled();
  logged.mockRestore();
});

test("with Reduce Motion on, it changes at once with no blur", async () => {
  reduceMotion.mockResolvedValue(true);
  const change = jest.fn();
  await show(change);
  await tap("A");
  expect(change).toHaveBeenCalledTimes(1);
  expect(veil()).toBeNull();
});
