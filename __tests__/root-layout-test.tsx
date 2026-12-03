import { act, render, screen } from "@testing-library/react-native";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";

import RootLayout from "../src/app/_layout";
import { openDb, type Db } from "../src/db/client";

jest.mock("../src/global.css", () => ({}));
jest.mock("../src/db/client", () => ({ openDb: jest.fn() }));
jest.mock("expo-font", () => ({ useFonts: jest.fn() }));
jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn(),
  hide: jest.fn(),
}));
jest.mock("expo-router", () => {
  const { Text } = jest.requireActual("react-native");
  const Stack = () => <Text>screens</Text>;
  Stack.Protected = () => null;
  Stack.Screen = () => null;
  return { Stack, usePathname: () => "/", router: { navigate: jest.fn() } };
});
jest.mock("../src/domain/guest", () => ({ findGuest: () => null }));

const mockFonts = jest.mocked(useFonts);
const mockOpenDb = jest.mocked(openDb);
const hide = jest.mocked(SplashScreen.hide);

beforeEach(() => {
  hide.mockReset();
  mockOpenDb.mockReset();
});

const splash = () => screen.queryByTestId("splash");
const wait = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("our splash takes over from the phone's, and shows the logo", async () => {
  mockFonts.mockReturnValue([true, null]);
  mockOpenDb.mockResolvedValue({} as Db);
  await render(<RootLayout />);
  expect(hide).toHaveBeenCalled();
  expect(
    screen.getByRole("image", { name: "Reshit. Start the work that matters." }),
  ).toBeOnTheScreen();
  // Screen readers stay on the splash, not the app behind it.
  expect(splash()).toHaveProp("accessibilityViewIsModal", true);
  await wait(1400);
  expect(splash()).not.toBeNull();
  await wait(200);
  expect(splash()).toBeNull();
});

test("the splash stays until the fonts are ready", async () => {
  mockFonts.mockReturnValue([false, null]);
  mockOpenDb.mockResolvedValue({} as Db);
  const { rerender } = await render(<RootLayout />);
  await wait(5000);
  expect(splash()).not.toBeNull();
  expect(screen.queryByText("screens")).toBeNull();

  mockFonts.mockReturnValue([true, null]);
  await rerender(<RootLayout />);
  expect(splash()).toBeNull();
  expect(screen.getByText("screens")).toBeOnTheScreen();
});

test("the splash stays until the database is ready", async () => {
  mockFonts.mockReturnValue([true, null]);
  let open: (db: Db) => void = () => {};
  mockOpenDb.mockReturnValue(new Promise((resolve) => (open = resolve)));
  await render(<RootLayout />);
  await wait(5000);
  expect(splash()).not.toBeNull();

  await act(async () => open({} as Db));
  expect(splash()).toBeNull();
});

test("if fonts fail, the app still opens", async () => {
  mockFonts.mockReturnValue([false, new Error("missing")]);
  mockOpenDb.mockResolvedValue({} as Db);
  await render(<RootLayout />);
  await wait(2000);
  expect(splash()).toBeNull();
  expect(screen.getByText("screens")).toBeOnTheScreen();
});
