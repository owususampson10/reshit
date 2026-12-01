import { useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Decorative } from "./Decorative";
import { Logo } from "./Logo";

// Measured from Reshit_Individual_Screens/00_Splash.png, which is 941 wide.
const DESIGN_WIDTH = 941;
const COLORS = {
  background: "#FEF5F1",
  lilac: "#F5DBFD",
  mint: "#CFEBE6",
  yellow: "#FEE1A7",
};
const LILAC =
  "M463 0C425 75 435 150 520 205C580 244 650 266 705 285C765 304 800 336 830 388C860 440 890 466 941 480V0Z";
const MINT =
  "M0 0C90 4 170 56 235 126C290 188 350 226 430 248C490 264 530 291 555 336C590 390 575 448 575 448H0Z";
const YELLOW =
  "M378 448C430 390 520 352 600 301C690 236 780 217 870 217C900 219 925 222 941 225V448Z";

/** The opening screen. Always light, like the picture. */
export function Splash() {
  const { width, height } = useWindowDimensions();
  const scale = width / DESIGN_WIDTH;
  const logo = 680 * scale;

  return (
    <View
      testID="splash"
      accessibilityViewIsModal
      className="absolute inset-0"
      style={{ backgroundColor: COLORS.background }}
    >
      <Decorative className="absolute right-0 top-0">
        <Svg width={width} height={480 * scale} viewBox="0 0 941 480">
          <Path d={LILAC} fill={COLORS.lilac} />
        </Svg>
      </Decorative>
      <Decorative className="absolute bottom-0 left-0">
        <Svg width={width} height={448 * scale} viewBox="0 0 941 448">
          <Path d={MINT} fill={COLORS.mint} />
          <Path d={YELLOW} fill={COLORS.yellow} />
        </Svg>
      </Decorative>
      <View
        className="absolute"
        style={{
          left: 126 * scale,
          top: height * 0.478 - logo / 2,
        }}
      >
        <Logo size={logo} />
      </View>
    </View>
  );
}
