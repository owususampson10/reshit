import { act, render } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";

import TabsLayout from "../src/app/(tabs)/_layout";
import { ThemeProvider } from "../src/ui/theme";

const seen: { animation?: string }[] = [];
jest.mock("expo-router/js-tabs", () => {
  const Tabs = (props: { screenOptions: { animation?: string } }) => {
    seen.push(props.screenOptions);
    return null;
  };
  Tabs.Screen = () => null;
  return { Tabs };
});
const reduceMotion = jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled");

async function show() {
  seen.length = 0;
  await render(
    <ThemeProvider>
      <TabsLayout />
    </ThemeProvider>,
  );
  await act(async () => {});
  return seen[seen.length - 1];
}

test("tabs cross-fade", async () => {
  reduceMotion.mockResolvedValue(false);
  expect((await show()).animation).toBe("fade");
});

test("with Reduce Motion on, tabs switch at once", async () => {
  reduceMotion.mockResolvedValue(true);
  expect((await show()).animation).toBe("none");
});
