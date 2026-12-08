import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { LevelChoice } from "../LevelChoice";

const mockScreen = jest.fn();
jest.mock("@/ui/textSize", () => ({
  ...jest.requireActual("@/ui/textSize"),
  useScreen: () => mockScreen(),
}));

const show = async (width: number, fontScale: number) => {
  mockScreen.mockReturnValue({ width, height: 800, scale: 3, fontScale });
  await render(<LevelChoice name="Independent" detail="No prompts" chosen={false} onPress={() => {}} />);
  return StyleSheet.flatten(screen.getByRole("radio").props.style) ?? {};
};

// Task 26: at 200% on a 360-wide phone, "Independent" broke in two beside the
// circle. Too narrow for the words, the circle goes above them.
test("beside the words normally, as in 11_Support_Level.png", async () => {
  expect((await show(404, 2)).flexDirection).not.toBe("column");
  expect((await show(360, 1)).flexDirection).not.toBe("column");
});

test("above the words when the screen is too narrow for the text size", async () => {
  const style = await show(360, 2);
  expect(style.flexDirection).toBe("column");
  expect(style.alignItems).toBe("flex-start");
});
