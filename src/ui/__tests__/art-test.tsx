import { fireEvent, render, screen } from "@testing-library/react-native";
import { useEffect, type ReactElement, type ReactNode } from "react";
import { StyleSheet } from "react-native";

import { Art } from "../Art";
import { Banner } from "../Banner";
import { Button } from "../Button";
import { Icon, ICON_NAMES } from "../Icon";
import { Logo, Wordmark } from "../Logo";
import { ThemeProvider, useTheme } from "../theme";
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
/** The app opens in Light, so a test picks its theme. */
function Themed({
  theme,
  children,
}: {
  theme: "light" | "dark";
  children: ReactNode;
}) {
  const { setPreference } = useTheme();
  useEffect(() => setPreference(theme), [setPreference, theme]);
  return children;
}
/** Everything drawn, so colours can be checked without knowing the structure. */
const drawn = () => JSON.stringify(screen.toJSON());
// react-native-svg turns "#rrggbb" into this number.
const argb = (hex: string) => String(0xff000000 + parseInt(hex.slice(1), 16));

describe("Icon", () => {
  test("has every icon in the design, plus Android's back arrow", () => {
    expect(ICON_NAMES).toHaveLength(27);
    expect(ICON_NAMES).toContain("arrow-back");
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
    await show(
      <Themed theme={theme}>
        <Icon name="back" color="primary-text" />
      </Themed>,
    );
    expect(drawn()).toContain(argb(colors[theme]["primary-text"]));
  });
});

describe("Logo", () => {
  test.each([
    ["Logo", "Reshit. Start the work that matters.", <Logo key="l" size={200} />],
    ["Wordmark", "Reshit", <Wordmark key="w" width={118} />],
  ])("%s is read out once", async (_name, name, ui) => {
    await show(ui);
    expect(screen.getAllByRole("image", { name })).toHaveLength(1);
  });

  test.each(["light", "dark"] as const)(
    "the wordmark is green with three bars in %s mode",
    async (theme) => {
      await show(<Themed theme={theme}>{<Wordmark width={118} />}</Themed>);
      expect(drawn()).toContain(argb(colors[theme]["brand-deep"]));
      expect(drawn()).toContain(argb(colors[theme]["primary-text"]));
    },
  );

  test("the tagline is real text, so it can grow", async () => {
    await show(<Wordmark width={118} />);
    expect(screen.getByText("Start the work that matters.")).toBeOnTheScreen();
  });

  test.each([
    [0.8, 515],
    [1, 515],
    [1.2, 618],
    [2, 669.5],
  ])("at text size %d the lettering is %d wide", async (scale, width) => {
    phone(844, scale);
    await show(<Wordmark width={515} />);
    const style = StyleSheet.flatten(
      screen.getByRole("image", { name: "Reshit" }).props.style,
    );
    expect(style.width * (515 / 598)).toBeCloseTo(width, 1);
  });
});

describe("Art", () => {
  test.each([
    "now",
    "reflection",
    "settings",
    "task",
    "writing",
    "thinking",
  ] as const)("%s is skipped by screen readers and isn't stretched", async (name) => {
    await show(<Art name={name} />);
    expect(screen.queryByTestId(`picture-${name}`)).toBeNull();
    expect(
      screen.getByTestId(`picture-${name}`, { includeHiddenElements: true }),
    ).toHaveProp("resizeMode", "contain");
  });

  test("grows with the phone's width, but not on a wide window", async () => {
    const widthAt = async (width: number) => {
      mockWindow.mockReturnValue({ width, height: 900, scale: 3, fontScale: 1 });
      const { unmount } = await show(<Art name="writing" />);
      const style = StyleSheet.flatten(
        screen.getByTestId("art-writing", { includeHiddenElements: true }).props
          .style,
      );
      await unmount();
      return style.width;
    };
    expect(await widthAt(404)).toBe(404);
    expect(await widthAt(320)).toBe(320);
    expect(await widthAt(1400)).toBe(480);
  });

  test.each(["task", "settings"] as const)(
    "%s has no person, so its shape goes dark and text on it stays readable",
    async (name) => {
      await show(
        <Themed theme="dark">
          <Art name={name} />
        </Themed>,
      );
      const color = name === "task" ? "pink" : "primary-tint-strong";
      expect(drawn()).toContain(argb(colors.dark[color]));
      expect(drawn()).not.toContain(argb(colors.light[color]));
    },
  );

  test("shapes stay light in dark mode, so dark hair shows", async () => {
    await show(
      <Themed theme="dark">
        <Art name="now" />
      </Themed>,
    );
    expect(drawn()).toContain(argb(colors.light["primary-tint-strong"]));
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
