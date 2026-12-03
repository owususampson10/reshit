import {
  act,
  fireEvent,
  render as renderBare,
  screen,
} from "@testing-library/react-native";
import type { ReactElement } from "react";
import * as Haptics from "expo-haptics";
import { AccessibilityInfo, Animated, Platform } from "react-native";

import { haptic } from "../feedback";
import { BarrierTile } from "../BarrierTile";
import { Button } from "../Button";
import { SegmentedControl } from "../SegmentedControl";
import { SelectField } from "../SelectField";
import { ThemeProvider } from "../theme";
import { TopBar } from "../TopBar";

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success", Error: "error" },
}));

const render = (ui: ReactElement) => renderBare(ui, { wrapper: ThemeProvider });

function on(os: "ios" | "android" | "web") {
  jest.replaceProperty(Platform, "OS", os);
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("haptics", () => {
  test("on iPhone each kind is the matching system feel", async () => {
    on("ios");
    haptic("select");
    haptic("tap");
    haptic("success");
    haptic("error");
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith("light");
    expect(Haptics.notificationAsync).toHaveBeenCalledWith("success");
    expect(Haptics.notificationAsync).toHaveBeenCalledWith("error");
  });

  test.each(["android", "web"] as const)("none on %s", (os) => {
    on(os);
    haptic("select");
    haptic("success");
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  test("a phone that can't buzz doesn't break the tap", async () => {
    on("ios");
    jest.mocked(Haptics.selectionAsync).mockRejectedValueOnce(new Error("off"));
    expect(() => haptic("select")).not.toThrow();
    await Promise.resolve();
  });

  test("choosing a barrier, a setting or a category gives one selection tick", async () => {
    on("ios");
    await render(
      <>
        <BarrierTile barrier="unclear" label="Unclear" chosen={false} onPress={() => {}} />
        <SegmentedControl
          label="Theme"
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          value="light"
          onChange={() => {}}
        />
      </>,
    );
    await fireEvent.press(screen.getByRole("radio", { name: "Unclear" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Dark" }));
    // The one already chosen changes nothing, so it doesn't tick.
    await fireEvent.press(screen.getByRole("radio", { name: "Light" }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
  });

  test("a category choice ticks too", async () => {
    on("ios");
    await render(
      <SelectField
        label="Category"
        optional="(optional)"
        icon="briefcase"
        placeholder="Choose"
        options={["Work", "Home"]}
        value={null}
        onChange={() => {}}
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Category, Choose" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Work" }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });
});

describe("press-in", () => {
  // The scale moves on the native side, so the test checks what was asked for.
  const sinks = () => jest.spyOn(Animated, "timing");
  const asked = (spy: jest.SpyInstance) =>
    spy.mock.calls.map(([, config]) => config as Animated.TimingAnimationConfig);

  test("a button sinks a little while pressed, and comes back", async () => {
    const spy = sinks();
    await render(<Button label="Go" onPress={() => {}} />);
    await fireEvent(screen.getByRole("button", { name: "Go" }), "pressIn");
    await fireEvent(screen.getByRole("button", { name: "Go" }), "pressOut");
    expect(asked(spy)).toMatchObject([
      { toValue: 0.97, duration: 120, useNativeDriver: true },
      { toValue: 1, duration: 120, useNativeDriver: true },
    ]);
  });

  test("with reduce motion it stays still", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValueOnce(true);
    const spy = sinks();
    await render(<Button label="Go" onPress={() => {}} />);
    await act(async () => {});
    await fireEvent(screen.getByRole("button", { name: "Go" }), "pressIn");
    expect(spy).not.toHaveBeenCalled();
  });

  test("barrier tiles sink too", async () => {
    const spy = sinks();
    await render(<BarrierTile barrier="unclear" label="Unclear" chosen={false} onPress={() => {}} />);
    await fireEvent(screen.getByRole("radio", { name: "Unclear" }), "pressIn");
    expect(asked(spy)).toMatchObject([{ toValue: 0.97 }]);
  });
});

describe("Back in the top bar", () => {
  test("on iPhone it reads '‹ Back', as in the pictures", async () => {
    on("ios");
    await render(<TopBar onBack={() => {}} onCancel={() => {}} />);
    expect(screen.getByText("Back")).toBeOnTheScreen();
  });

  test("on Android it's a plain arrow, still called Back", async () => {
    on("android");
    const back = jest.fn();
    await render(<TopBar onBack={back} onCancel={() => {}} />);
    expect(screen.queryByText("Back")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(back).toHaveBeenCalled();
    expect(screen.getByText("Cancel")).toBeOnTheScreen();
  });
});
