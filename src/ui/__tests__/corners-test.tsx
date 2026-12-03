import { render as renderBare, screen } from "@testing-library/react-native";
import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { Banner } from "../Banner";
import { Button } from "../Button";
import { SMOOTH } from "../corners";
import { Panel } from "../Panel";
import { ThemeProvider } from "../theme";

const render = (ui: ReactElement) => renderBare(ui, { wrapper: ThemeProvider });

test("smooth corners are the iPhone's continuous curve", () => {
  expect(SMOOTH).toEqual({ borderCurve: "continuous" });
});

test("buttons, panels and banners use them", async () => {
  await render(
    <>
      <Button label="Go" onPress={() => {}} />
      <Panel>
        <Text testID="in-panel">Hi</Text>
      </Panel>
      <Banner title="Welcome back." body="No backlog to clear." />
    </>,
  );
  expect(screen.getByRole("button", { name: "Go" })).toHaveStyle(SMOOTH);
  expect(screen.getByTestId("in-panel").parent).toHaveStyle(SMOOTH);
  // The banner's title sits in an inner box; its outer box is the rounded one.
  let banner = screen.getByText("Welcome back.").parent;
  while (banner && !String(banner.props.className ?? "").includes("rounded-lg")) {
    banner = banner.parent;
  }
  expect(banner).toHaveStyle(SMOOTH);
});

/** Every .tsx file under src, tests left out. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return name === "__tests__" ? [] : sources(path);
    }
    return path.endsWith(".tsx") ? [path] : [];
  });
}

// Pills are fully round, where the curve makes no difference.
const ROUNDED = /\brounded-(sm|md|lg|xl)\b/g;

test("every rounded corner in the app is smooth, so new screens can't forget", () => {
  const root = join(__dirname, "..", "..");
  const missing = sources(root).filter((file) => {
    const code = readFileSync(file, "utf8");
    const rounded = ROUNDED.test(code);
    ROUNDED.lastIndex = 0;
    // One SMOOTH is the import (or the definition); a file with corners uses it too.
    const smooth = code.match(/\bSMOOTH\b/g)?.length ?? 0;
    return rounded && smooth < 2;
  });
  expect(missing.map((file) => file.slice(root.length + 1))).toEqual([]);
});
