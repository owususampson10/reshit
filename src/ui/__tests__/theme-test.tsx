import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Appearance, Pressable, Text } from "react-native";

import { ThemeProvider, useTheme, type ThemePreference } from "../theme";
import { colors } from "../tokens";

const mockSystem = jest.fn();
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: () => mockSystem(),
}));

// Leaves the variables readable, so a test can see what reaches the screen.
jest.mock("nativewind", () => ({ vars: (values: object) => values }));

const setNative = jest.spyOn(Appearance, "setColorScheme");
beforeEach(() => {
  mockSystem.mockReturnValue("light");
  setNative.mockReset();
});

function Probe() {
  const { theme, preference, setPreference, colors: current } = useTheme();
  return (
    <>
      <Text>{`${preference} ${theme} ${current["bg-screen"]}`}</Text>
      {(["light", "dark", "system"] as ThemePreference[]).map((p) => (
        <Pressable key={p} accessibilityRole="button" onPress={() => setPreference(p)}>
          <Text>{p}</Text>
        </Pressable>
      ))}
    </>
  );
}

const app = (
  <ThemeProvider>
    <Probe />
  </ThemeProvider>
);
const shows = (text: string) =>
  expect(screen.getByText(text)).toBeOnTheScreen();
const choose = async (name: string) => {
  await fireEvent.press(screen.getByRole("button", { name }));
};

test("opens in Light, even on a dark phone, as in the design", async () => {
  mockSystem.mockReturnValue("dark");
  await render(app);
  shows(`light light ${colors.light["bg-screen"]}`);
});

test.each(["light", "dark"] as const)("follows a %s phone", async (system) => {
  mockSystem.mockReturnValue(system);
  await render(app);
  await choose("system");
  shows(`system ${system} ${colors[system]["bg-screen"]}`);
});

test.each(["light", "dark"] as const)(
  "every %s colour reaches the screen as a variable",
  async (name) => {
    await render(app);
    await choose(name);
    const expected = Object.fromEntries(
      Object.entries(colors[name]).map(([key, value]) => [
        `--color-${key}`,
        value,
      ]),
    );
    expect(screen.root).toHaveStyle(expected);
  },
);

test.each([null, undefined, "unspecified"])(
  "an unknown phone setting (%s) means light",
  async (system) => {
    mockSystem.mockReturnValue(system);
    await render(app);
    await choose("system");
    shows(`system light ${colors.light["bg-screen"]}`);
  },
);

test("follows the phone when it changes", async () => {
  const { rerender } = await render(app);
  await choose("system");
  mockSystem.mockReturnValue("dark");
  await act(async () => {
    await rerender(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
  });
  shows(`system dark ${colors.dark["bg-screen"]}`);
});

test("the user's choice beats the phone, and System goes back to it", async () => {
  await render(app);
  await choose("dark");
  shows(`dark dark ${colors.dark["bg-screen"]}`);
  await choose("system");
  shows(`system light ${colors.light["bg-screen"]}`);
});

test("keyboards and alerts get the same choice", async () => {
  await render(app);
  expect(setNative).toHaveBeenLastCalledWith("light");
  await choose("dark");
  expect(setNative).toHaveBeenLastCalledWith("dark");
  await choose("system");
  expect(setNative).toHaveBeenLastCalledWith("unspecified");
});
