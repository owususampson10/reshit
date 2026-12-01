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
  return { Stack };
});
jest.mock("../src/domain/guest", () => ({ findGuest: () => null }));

const mockFonts = jest.mocked(useFonts);
const mockOpenDb = jest.mocked(openDb);
const hide = jest.mocked(SplashScreen.hide);

beforeEach(() => {
  hide.mockReset();
  mockOpenDb.mockReset();
});

test("the splash stays until the fonts are ready", async () => {
  mockFonts.mockReturnValue([false, null]);
  mockOpenDb.mockResolvedValue({} as Db);
  const { rerender } = await render(<RootLayout />);
  expect(hide).not.toHaveBeenCalled();
  expect(screen.queryByText("screens")).toBeNull();

  mockFonts.mockReturnValue([true, null]);
  await rerender(<RootLayout />);
  expect(hide).toHaveBeenCalled();
  expect(screen.getByText("screens")).toBeOnTheScreen();
});

test("the splash stays until the database is ready", async () => {
  mockFonts.mockReturnValue([true, null]);
  let open: (db: Db) => void = () => {};
  mockOpenDb.mockReturnValue(new Promise((resolve) => (open = resolve)));
  await render(<RootLayout />);
  expect(hide).not.toHaveBeenCalled();

  await act(async () => open({} as Db));
  expect(hide).toHaveBeenCalled();
});

test("if fonts fail, the app still opens", async () => {
  mockFonts.mockReturnValue([false, new Error("missing")]);
  mockOpenDb.mockResolvedValue({} as Db);
  await render(<RootLayout />);
  expect(hide).toHaveBeenCalled();
  expect(screen.getByText("screens")).toBeOnTheScreen();
});
