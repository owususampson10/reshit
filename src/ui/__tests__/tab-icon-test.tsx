import { render, screen } from "@testing-library/react-native";

import { Icon } from "../Icon";
import { ThemeProvider } from "../theme";
import { colors } from "../tokens";

const argb = (hex: string) => String(0xff000000 + parseInt(hex.slice(1), 16));

test.each(["home", "reflection", "settings"] as const)(
  "%s can be filled in, so the open tab isn't shown by colour alone",
  async (name) => {
    const draw = async (filled: boolean) => {
      const { unmount } = await render(
        <ThemeProvider>
          <Icon name={name} color="primary-text" filled={filled} />
        </ThemeProvider>,
      );
      const out = JSON.stringify(screen.toJSON());
      await unmount();
      return out;
    };
    const outline = await draw(false);
    const filled = await draw(true);
    expect(filled).not.toBe(outline);
    expect(filled.split(argb(colors.light["primary-text"])).length).toBeGreaterThan(
      outline.split(argb(colors.light["primary-text"])).length,
    );
  },
);
