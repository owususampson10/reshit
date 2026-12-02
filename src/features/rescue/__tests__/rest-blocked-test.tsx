import {
  fireEvent,
  render as renderBare,
  screen,
} from "@testing-library/react-native";
import type { ReactElement } from "react";
import { AccessibilityInfo } from "react-native";

import Blocked from "@/app/blocked";
import Rest from "@/app/rest";
import { outcome, rescueEpisode } from "@/db/schema";
import { createTestDb } from "@/db/testing/test-db";
import { SUGGESTION_IDS, type Barrier } from "@/domain/barriers";
import {
  captureDuty,
  chooseBarrier,
  markBlocked,
  recordOutcome,
  type Ctx,
} from "@/domain/usecases";
import { strings } from "@/strings/en";
import { ThemeProvider } from "@/ui/theme";

const render = (ui: ReactElement) => renderBare(ui, { wrapper: ThemeProvider });

// The real database and use-cases; only the router and providers are stand-ins.
const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: () => true,
};
let mockDb: Ctx["db"];
jest.mock("expo-router", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    useRouter: () => mockRouter,
    useFocusEffect: () => {},
    Redirect: ({ href }: { href: string }) => <Text>{`redirect ${href}`}</Text>,
  };
});
let mockIds = 0;
jest.mock("expo-crypto", () => ({ randomUUID: () => `ui-${++mockIds}` }));
jest.mock("@/db/provider", () => ({ useDb: () => mockDb }));
jest.mock("@/features/profile/ProfileProvider", () => ({
  useProfile: () => ({ ownerId: "guest" }),
}));

let sqlite: Awaited<ReturnType<typeof createTestDb>>["sqlite"];
let ctx: Ctx;

beforeEach(async () => {
  const created = await createTestDb();
  sqlite = created.sqlite;
  mockDb = created.db;
  let n = 0;
  ctx = {
    db: created.db,
    ownerId: "guest",
    now: () => new Date(Date.parse("2026-12-02T10:00:00Z") + n * 1000),
    newId: () => `id-${++n}`,
  };
  jest.clearAllMocks();
});
afterEach(() => sqlite.close());

function pick(barrier: Barrier) {
  const made = captureDuty(ctx, { title: "Client report" });
  if (!made.ok) throw new Error(made.error);
  const chosen = chooseBarrier(ctx, { dutyId: made.value.id, barrier });
  if (!chosen.ok) throw new Error(chosen.error);
  return chosen.value;
}
const outcomes = () => ctx.db.select().from(outcome).all();

describe("Need rest", () => {
  test("shows the usual idea and rests in one tap, then goes home", async () => {
    pick("need_rest");
    await render(<Rest />);
    expect(screen.getByText(strings.rest.suggestions.pause)).toBeOnTheScreen();

    const button = screen.getByRole("button", { name: strings.rest.rest });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(outcomes()).toEqual([expect.objectContaining({ type: "rested" })]);
    expect(mockRouter.dismissTo).toHaveBeenCalledTimes(1);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/");
  });

  test("a repeat offers the other idea, and the usual one back", async () => {
    const first = pick("need_rest");
    recordOutcome(ctx, { episodeId: first.id, type: "rested" });
    const duty = ctx.db.select().from(rescueEpisode).all()[0].responsibilityId;
    chooseBarrier(ctx, { dutyId: duty, barrier: "need_rest" });

    await render(<Rest />);
    expect(
      screen.getByText(strings.rest.suggestions.reduce_to_essential),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: strings.suggestion.usual }));
    expect(screen.getByText(strings.rest.suggestions.pause)).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: strings.suggestion.usual }),
    ).toBeNull();
  });

  test("the wrong barrier is sent back to choose", async () => {
    pick("unclear");
    await render(<Rest />);
    expect(screen.getByText("redirect /barrier")).toBeOnTheScreen();
  });

  test("no wording reads as failure", () => {
    const all = JSON.stringify([
      strings.rest,
      strings.blocked,
      strings.firstAction,
      strings.paths,
    ]).toLowerCase();
    for (const word of ["fail", "give up", "didn't", "lazy", "should"]) {
      expect(all).not.toContain(word);
    }
  });
});

test("First action has a hint for every idea the barrier rule can give", () => {
  expect(Object.keys(strings.firstAction.hints).sort()).toEqual(
    [...SUGGESTION_IDS].sort(),
  );
});

describe("Missing something", () => {
  test("asks the brief's question and saves what is needed", async () => {
    pick("missing_resource");
    await render(<Blocked />);
    expect(screen.getByText(strings.blocked.title)).toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByLabelText(strings.blocked.need),
      "Access to the drive",
    );
    const save = screen.getByRole("button", { name: strings.blocked.save });
    await fireEvent.press(save);
    await fireEvent.press(save);
    expect(outcomes()).toEqual([
      expect.objectContaining({ type: "blocked", note: "Access to the drive" }),
    ]);
    expect(mockRouter.dismissTo).toHaveBeenCalledTimes(1);
  });

  test("blank is refused kindly and the field keeps what was typed", async () => {
    pick("missing_resource");
    await render(<Blocked />);
    const field = screen.getByLabelText(strings.blocked.need);
    await fireEvent.changeText(field, "   ");
    await fireEvent.press(screen.getByRole("button", { name: strings.blocked.save }));
    expect(screen.getByText(strings.blocked.errors.need_blank)).toBeOnTheScreen();
    expect(outcomes()).toEqual([]);

    await fireEvent.changeText(field, "x".repeat(241));
    await fireEvent.press(screen.getByRole("button", { name: strings.blocked.save }));
    expect(
      screen.getByText(strings.blocked.errors.need_too_long),
    ).toBeOnTheScreen();
    expect(field.props.value).toBe("x".repeat(241));
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
  });
});

test("after showing the usual idea, screen-reader focus moves to it", async () => {
  const focus = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent");
  const first = pick("missing_resource");
  markBlocked(ctx, { episodeId: first.id, need: "A file" });
  chooseBarrier(ctx, { dutyId: first.responsibilityId, barrier: "missing_resource" });
  await render(<Blocked />);
  expect(focus).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: strings.suggestion.usual }));
  expect(focus).toHaveBeenCalledTimes(1);
  expect(focus).toHaveBeenCalledWith(expect.anything(), "focus");
});
