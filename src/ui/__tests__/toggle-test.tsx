import { fireEvent, render, screen } from "@testing-library/react-native";

import { ThemeProvider } from "../theme";
import { Toggle } from "../Toggle";
import { colors } from "../tokens";

const show = (on: boolean, onChange = jest.fn()) =>
  render(
    <ThemeProvider>
      <Toggle label="Reminder" on={on} onChange={onChange} />
    </ThemeProvider>,
  );

describe("Toggle", () => {
  test("is the phone's own switch, named and showing its state", async () => {
    await show(true);
    expect(screen.getByRole("switch", { name: "Reminder" })).toBeChecked();
  });

  test("tells the caller the new value", async () => {
    const onChange = jest.fn();
    await show(false, onChange);
    await fireEvent(screen.getByRole("switch"), "valueChange", true);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  // The off track was 1.58:1 on the screen. border-control is 3:1 or more on
  // every background, in both themes; on iOS it is the outline round the fill.
  test("off, it is outlined in border-control so it can be seen", async () => {
    await show(false);
    // The iPhone switch: tintColor is the off outline, the style its fill.
    const props = screen.getByRole("switch").props;
    expect(props.tintColor).toBe(colors.light["border-control"]);
    expect(props.onTintColor).toBe(colors.light.primary);
    expect(props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ backgroundColor: colors.light.track })]),
    );
  });
});
