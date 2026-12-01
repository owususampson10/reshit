import { useWindowDimensions } from "react-native";

/** The screen designs are this wide. */
const DESIGN_WIDTH = 404;

/** Turns a measurement from a screen design into this phone's size. */
export function useDesignScale() {
  const { width } = useWindowDimensions();
  // Tablets and desktop windows don't blow the pictures up.
  return Math.min(width, 480) / DESIGN_WIDTH;
}
