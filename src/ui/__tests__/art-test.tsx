import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Banner } from "../Banner";
import { Blob } from "../Blob";
import { Button } from "../Button";
import { Icon, ICON_NAMES } from "../Icon";
import { Illustration, illustrationHeight } from "../Illustration";
import { Logo, Wordmark } from "../Logo";
import { Text } from "../Text";
import { ThemeProvider } from "../theme";
import { colors } from "../tokens";

const mockScheme = jest.fn();
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: () => mockScheme(),
}));
const mockWindow = jest.fn();
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow(),
}));
const phone = (height: number, fontScale: number) =>
  mockWindow.mockReturnValue({ width: 390, height, scale: 3, fontScale });

beforeEach(() => {
  mockScheme.mockReturnValue("light");
  phone(844, 1);
});

const show = (ui: ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
/** Everything drawn, so colours can be checked without knowing the structure. */
const drawn = () => JSON.stringify(screen.toJSON());
// react-native-svg turns "#rrggbb" into this number.
const argb = (hex: string) => String(0xff000000 + parseInt(hex.slice(1), 16));

describe("Icon", () => {
  test("has every icon in the design", () => {
    expect(ICON_NAMES).toHaveLength(26);
  });

  test.each(ICON_NAMES)("%s draws, and screen readers skip it", async (name) => {
    await show(<Icon name={name} />);
    const icon = screen.getByTestId(`icon-${name}`, {
      includeHiddenElements: true,
    });
    expect(icon).toBeTruthy();
    expect(screen.queryByTestId(`icon-${name}`)).toBeNull();
    expect(drawn()).toMatch(/RNSVG(Path|Circle|Rect)/);
  });

  test.each(["light", "dark"] as const)("uses %s colours", async (theme) => {
    mockScheme.mockReturnValue(theme);
    await show(<Icon name="back" color="primary-text" />);
    expect(drawn()).toContain(argb(colors[theme]["primary-text"]));
  });
});

describe("Logo", () => {
  test.each([
    ["Logo", <Logo key="l" height={200} />],
    ["Wordmark", <Wordmark key="w" />],
  ])("%s is read out once, as Reshit", async (_name, ui) => {
    await show(ui);
    expect(screen.getAllByRole("image", { name: "Reshit" })).toHaveLength(1);
  });

  test.each(["light", "dark"] as const)(
    "the letters can be seen in %s mode",
    async (theme) => {
      mockScheme.mockReturnValue(theme);
      await show(<Wordmark />);
      expect(drawn()).toContain(argb(colors[theme].ink));
    },
  );

  test("the tagline is real text, so it can grow", async () => {
    await show(<Wordmark tagline />);
    expect(screen.getByText("Start the work that matters.")).toBeOnTheScreen();
  });

  test.each([
    [0.8, 40],
    [1, 40],
    [1.25, 50],
    [2, 60],
  ])("at text size %d the name is %d tall", async (scale, height) => {
    phone(844, scale);
    await show(<Wordmark />);
    expect(screen.getByRole("image", { name: "Reshit" })).toHaveStyle({
      height,
    });
  });
});

describe("illustrationHeight: pictures shrink before text does", () => {
  test.each([
    ["normal", 844, 1, 200],
    ["larger text", 844, 1.25, 160],
    ["much larger text", 844, 1.6, 125],
    ["very large text: hidden", 844, 2, 0],
    ["short phone", 568, 1, 150],
    ["iPhone SE", 667, 1, 150],
    ["short phone with larger text", 568, 1.25, 120],
    ["smaller text doesn't blow it up", 844, 0.8, 200],
  ])("%s", (_name, height, fontScale, expected) => {
    expect(illustrationHeight(200, { height, fontScale })).toBe(expected);
  });
});

describe("Illustration", () => {
  test("screen readers skip it and it isn't stretched", async () => {
    await show(<Illustration name="rest" height={200} />);
    expect(screen.queryByTestId("illustration-rest")).toBeNull();
    const art = screen.getByTestId("illustration-rest", {
      includeHiddenElements: true,
    });
    expect(art).toHaveProp("resizeMode", "contain");
    expect(art.parent).toHaveStyle({ height: 200 });
  });

  test("the shape behind dark hair stays light in dark mode", async () => {
    mockScheme.mockReturnValue("dark");
    await show(<Illustration name="rest" height={200} />);
    expect(drawn()).toContain(argb(colors.light["primary-tint"]));
  });

  test("a scene with its own shape doesn't get a second one", async () => {
    await show(<Illustration name="thinking" height={200} />);
    expect(
      screen.queryByTestId("illustration-backdrop", {
        includeHiddenElements: true,
      }),
    ).toBeNull();
  });

  test("is gone at very large text", async () => {
    phone(844, 2);
    await show(<Illustration name="rest" height={200} />);
    expect(
      screen.queryByTestId("illustration-rest", { includeHiddenElements: true }),
    ).toBeNull();
  });
});

describe("Blob", () => {
  test("screen readers get the text, not the shape", async () => {
    await show(
      <Blob color="lilac">
        <Text heading>Go do the work.</Text>
      </Blob>,
    );
    expect(
      screen.getByRole("header", { name: "Go do the work." }),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("blob-shape")).toBeNull();
    expect(drawn()).toContain(argb(colors.light.lilac));
  });
});

describe("Banner", () => {
  test("shows its title, text and button", async () => {
    const onPress = jest.fn();
    await show(
      <Banner
        title="Welcome back."
        body="No backlog to clear."
        spark
        action={<Button kind="secondary" label="Review" onPress={onPress} />}
      />,
    );
    expect(
      screen.getByRole("header", { name: "Welcome back." }),
    ).toBeOnTheScreen();
    expect(screen.getByText("No backlog to clear.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Review" }));
    expect(onPress).toHaveBeenCalled();
  });

  test.each([true, false])("sparks only when asked (%s)", async (spark) => {
    await show(<Banner title="Hi" spark={spark} />);
    const found = screen.queryByTestId("spark", { includeHiddenElements: true });
    expect(found !== null).toBe(spark);
    expect(screen.queryByTestId("spark")).toBeNull();
  });
});

test("a link button can have a chevron, read as just its label", async () => {
  await show(
    <Button kind="link" label="Go to Reflection" chevron onPress={jest.fn()} />,
  );
  expect(
    screen.getByRole("button", { name: "Go to Reflection" }),
  ).toBeOnTheScreen();
  expect(
    screen.getByTestId("icon-chevron-right", { includeHiddenElements: true }),
  ).toBeTruthy();
});
