import {
  fireEvent,
  render as renderBare,
  screen,
} from "@testing-library/react-native";
import { useState, type ReactElement } from "react";
import { AccessibilityInfo } from "react-native";

import { Button } from "../Button";
import { Screen } from "../Screen";
import { Text } from "../Text";
import { TextField } from "../TextField";
import { ThemeProvider } from "../theme";
import { TopBar } from "../TopBar";

// Stand-ins that show which props they were given.
jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual("react-native");
  return {
    SafeAreaView: (props: object) => <View testID="safe-area" {...props} />,
  };
});
jest.mock(
  "react-native/Libraries/Components/Keyboard/KeyboardAvoidingView",
  () => {
    const { View } = jest.requireActual("react-native");
    return {
      __esModule: true,
      default: (props: object) => <View testID="keyboard" {...props} />,
    };
  },
);

const mockWindow = jest.fn();
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow(),
}));
const phone = (width: number, fontScale: number) =>
  mockWindow.mockReturnValue({ width, height: 844, scale: 3, fontScale });

const render = (ui: ReactElement) =>
  renderBare(ui, { wrapper: ThemeProvider });

const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
beforeEach(() => {
  phone(390, 1);
  announce.mockReset();
});

describe("Text", () => {
  test("can be announced as a heading", async () => {
    await render(<Text heading>Make it doable.</Text>);
    expect(
      screen.getByRole("header", { name: "Make it doable." }),
    ).toBeOnTheScreen();
  });

  test("lets the phone's text size grow it without a limit", async () => {
    await render(<Text>Hello</Text>);
    const text = screen.getByText("Hello");
    expect(text.props.allowFontScaling).not.toBe(false);
    expect(text.props.maxFontSizeMultiplier).toBeUndefined();
    expect(text.props.numberOfLines).toBeUndefined();
  });
});

describe("Button", () => {
  test.each(["primary", "secondary", "link", "danger"] as const)(
    "%s is announced as a button and can be pressed",
    async (kind) => {
      const onPress = jest.fn();
      await render(<Button kind={kind} label="Start now" onPress={onPress} />);
      await fireEvent.press(screen.getByRole("button", { name: "Start now" }));
      expect(onPress).toHaveBeenCalledTimes(1);
    },
  );

  test("disabled: can't be pressed, says so, and gives the reason", async () => {
    const onPress = jest.fn();
    await render(
      <Button
        label="Save outcome"
        onPress={onPress}
        disabledReason="Choose what happened first."
      />,
    );
    const button = screen.getByRole("button", { name: "Save outcome" });
    expect(button).toBeDisabled();
    expect(button).toHaveProp(
      "accessibilityHint",
      "Choose what happened first.",
    );
    expect(screen.getByText("Choose what happened first.")).toBeOnTheScreen();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("TextField", () => {
  function Field(props: { error?: string; multiline?: boolean }) {
    const [value, setValue] = useState("Report");
    return (
      <TextField
        label="Task title"
        value={value}
        onChangeText={setValue}
        helper="Up to 160 characters."
        {...props}
      />
    );
  }
  const input = () => screen.getByLabelText("Task title");

  test("has a spoken label and helper", async () => {
    await render(<Field />);
    expect(input()).toHaveProp("accessibilityHint", "Up to 160 characters.");
    expect(screen.getByText("Up to 160 characters.")).toBeOnTheScreen();
  });

  test("passes on what's typed", async () => {
    await render(<Field />);
    await fireEvent.changeText(input(), "New");
    expect(input()).toHaveDisplayValue("New");
  });

  test("an error keeps the text, is shown, and is spoken with the field", async () => {
    const { rerender } = await render(<Field />);
    await fireEvent.changeText(input(), "My words");
    await rerender(<Field error="Type a title first." />);
    expect(input()).toHaveDisplayValue("My words");
    expect(screen.getByText("Type a title first.")).toBeOnTheScreen();
    expect(input()).toHaveProp(
      "accessibilityHint",
      "Type a title first. Up to 160 characters.",
    );
  });

  test("a new error is announced once; no error is silent", async () => {
    const { rerender } = await render(<Field />);
    expect(announce).not.toHaveBeenCalled();
    await rerender(<Field error="Type a title first." />);
    await rerender(<Field error="Type a title first." />);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith("Type a title first.");
  });

  test("the label isn't read twice", async () => {
    await render(<Field />);
    expect(screen.queryByText("Task title")).toBeNull();
    expect(
      screen.getByText("Task title", { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  test("private text isn't offered to autofill", async () => {
    await render(<Field />);
    expect(input()).toHaveProp("autoComplete", "off");
    expect(input()).toHaveProp("importantForAutofill", "no");
  });

  test("multi-line grows with its text", async () => {
    await render(<Field multiline />);
    expect(input()).toHaveProp("multiline", true);
    expect(input()).toHaveProp("scrollEnabled", false);
  });
});

describe("TopBar", () => {
  test("Back and Cancel work", async () => {
    const onBack = jest.fn();
    const onCancel = jest.fn();
    await render(<TopBar onBack={onBack} onCancel={onCancel} />);
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test("Cancel is left out when there's nothing to cancel", async () => {
    await render(<TopBar onBack={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  test.each([
    [390, 1, "top-bar-row"],
    [360, 1, "top-bar-row"],
    [430, 1.2, "top-bar-row"],
    [320, 1, "top-bar-below"],
    [390, 1.3, "top-bar-below"],
    [430, 2, "top-bar-below"],
  ])("%d wide at text size %d: the title sits in %s", async (width, scale, place) => {
    phone(width, scale);
    await render(
      <TopBar onBack={jest.fn()} onCancel={jest.fn()} title="Responsibility" />,
    );
    expect(screen.getByTestId(place)).toContainElement(
      screen.getByRole("header", { name: "Responsibility" }),
    );
  });
});

describe("Screen", () => {
  test("shows the bar, content and buttons, and taps work while typing", async () => {
    await render(
      <Screen top={<Text>bar</Text>} footer={<Text>buttons</Text>}>
        <Text>content</Text>
      </Screen>,
    );
    for (const part of ["bar", "content", "buttons"]) {
      expect(screen.getByText(part)).toBeOnTheScreen();
    }
    expect(screen.getByTestId("screen-scroll")).toHaveProp(
      "keyboardShouldPersistTaps",
      "handled",
    );
  });

  test("the buttons scroll with the content, so large text can't trap them", async () => {
    await render(
      <Screen footer={<Text>buttons</Text>}>
        <Text>content</Text>
      </Screen>,
    );
    expect(screen.getByTestId("screen-scroll")).toContainElement(
      screen.getByText("buttons"),
    );
  });

  test("the keyboard pushes content up on both platforms", async () => {
    await render(<Screen>{null}</Screen>);
    expect(screen.getByTestId("keyboard")).toHaveProp("behavior", "padding");
  });

  test("keeps clear of every edge, unless told otherwise", async () => {
    const { rerender } = await render(<Screen>{null}</Screen>);
    expect(screen.getByTestId("safe-area")).toHaveProp("edges", [
      "top",
      "right",
      "bottom",
      "left",
    ]);
    await rerender(<Screen edges={["top"]}>{null}</Screen>);
    expect(screen.getByTestId("safe-area")).toHaveProp("edges", ["top"]);
  });
});

describe("SegmentedControl", () => {
  test("each choice is easy to hit, though drawn shorter", async () => {
    const { SegmentedControl } = jest.requireActual("../SegmentedControl");
    await render(
      <SegmentedControl
        label="Theme"
        options={[{ value: "light", label: "Light" }]}
        value="light"
        onChange={jest.fn()}
      />,
    );
    expect(screen.getByRole("radio", { name: "Light" })).toHaveProp("hitSlop", {
      top: 3,
      bottom: 3,
    });
  });
});
