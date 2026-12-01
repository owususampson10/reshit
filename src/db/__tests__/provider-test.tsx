import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { openDb, type Db } from "../client";
import { DbProvider, useDb } from "../provider";

jest.mock("../client", () => ({ openDb: jest.fn() }));
const mockOpenDb = jest.mocked(openDb);

const fakeDb = { name: "fake" } as unknown as Db;

function Child() {
  return <Text>{useDb() === fakeDb ? "ready" : "wrong database"}</Text>;
}

const renderApp = () =>
  render(
    <DbProvider>
      <Child />
    </DbProvider>,
  );

beforeEach(() => {
  mockOpenDb.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

test("waits for the database before showing the app", async () => {
  let finish: (db: Db) => void = () => {};
  mockOpenDb.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await renderApp();
  expect(screen.queryByText("ready")).toBeNull();

  await act(async () => finish(fakeDb));
  expect(screen.getByText("ready")).toBeOnTheScreen();
});

test("a failure is explained without technical details, and can be retried", async () => {
  mockOpenDb.mockRejectedValueOnce(new Error("SQLITE_CORRUPT at /secret/path"));
  mockOpenDb.mockResolvedValueOnce(fakeDb);
  await renderApp();
  expect(screen.queryByText(/SQLITE_CORRUPT|secret/)).toBeNull();
  // Scrolls, so large text can't push the button off the screen.
  expect(screen.getByTestId("screen-scroll")).toContainElement(
    screen.getByRole("button", { name: "Try again" }),
  );

  await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText("ready")).toBeOnTheScreen();
  expect(mockOpenDb).toHaveBeenCalledTimes(2);
});

test("says when it has settled, whether it opened or failed", async () => {
  const onSettled = jest.fn();
  let fail: (error: Error) => void = () => {};
  mockOpenDb.mockReturnValue(new Promise((_, reject) => (fail = reject)));
  await render(
    <DbProvider onSettled={onSettled}>
      <Child />
    </DbProvider>,
  );
  expect(onSettled).not.toHaveBeenCalled();
  await act(async () => fail(new Error("no")));
  expect(onSettled).toHaveBeenCalledTimes(1);
});
