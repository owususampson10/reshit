import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import type { Barrier } from "@/domain/barriers";

import { Decorative } from "./Decorative";

// Drawn to match the icons in 04_Barrier.png, whose only source is a blurry
// crop. Illustration colours, the same in light and dark like the pictures.
const C = {
  lilac: "#BBA3E6",
  purple: "#9B6BC7",
  mountain: "#B19CDF",
  mountainBack: "#9F86D6",
  snow: "#EEE7FB",
  deep: "#6B46C1",
  screen: "#DCC5FB",
  puzzle: "#8E58A8",
  mattress: "#BFA0EE",
  pillow: "#D3C0F3",
  bubble: "#E8D2FB",
  dots: "#6A3D8A",
  zzz: "#4B2AB8",
  yellow: "#F5A623",
  bolt: "#FDD01B",
  pink: "#F46FA8",
  rain: "#E0569E",
  pole: "#3D2A63",
};

const ROUND = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

const DRAWINGS: Record<Barrier, React.ReactNode> = {
  unclear: (
    <>
      <Rect x={46} y={2} width={8} height={78} rx={3} fill={C.yellow} />
      <Path
        d="M24 13H74L84 23L74 33H24L14 23Z"
        fill={C.lilac}
        stroke={C.lilac}
        strokeWidth={3}
        {...ROUND}
      />
      <Path
        d="M26 40H72L81 50L72 60H26Z"
        fill={C.purple}
        stroke={C.purple}
        strokeWidth={3}
        {...ROUND}
      />
    </>
  ),
  too_large: (
    <>
      <Path d="M52 76L70 42L94 76Z" fill={C.mountainBack} {...ROUND} />
      <Path d="M8 76L46 16L84 76Z" fill={C.mountain} {...ROUND} />
      <Path d="M46 16L37 30L43 27L48 31L54 27Z" fill={C.snow} />
      <Path d="M46 17V2" stroke={C.pole} strokeWidth={2} {...ROUND} />
      <Path d="M46 2L60 6L46 11Z" fill={C.pink} />
    </>
  ),
  unpleasant: (
    <>
      <Path
        d="M22 50A12 12 0 0 1 24 26A17 17 0 0 1 56 18A14 14 0 0 1 80 32A10 10 0 0 1 78 50Z"
        fill={C.mountain}
      />
      <G stroke={C.rain} strokeWidth={3} {...ROUND}>
        <Path d="M30 58L27 66M44 58L41 66M58 58L55 66M72 58L69 66" />
      </G>
    </>
  ),
  fear: (
    <>
      <Path
        d="M50 4L78 14V38C78 56 66 68 50 77C34 68 22 56 22 38V14Z"
        fill={C.mountain}
      />
      <Path d="M54 18L39 44H50L45 64L62 36H51L57 18Z" fill={C.bolt} />
    </>
  ),
  distracted: (
    <>
      <Rect x={26} y={6} width={34} height={66} rx={7} fill={C.deep} />
      <Rect x={30} y={12} width={26} height={50} rx={3} fill={C.screen} />
      <Circle cx={43} cy={67} r={2} fill={C.screen} />
      <G stroke={C.yellow} strokeWidth={3} fill="none" {...ROUND}>
        <Path d="M68 28Q74 36 68 44M76 21Q86 36 76 51" />
      </G>
    </>
  ),
  missing_resource: (
    <Path
      transform="rotate(-14 50 46)"
      d="M28 26H43A7 7 0 1 1 57 26H72V40A7 7 0 1 1 72 54V68H57A7 7 0 1 0 43 68H28V54A7 7 0 1 0 28 40Z"
      fill={C.puzzle}
    />
  ),
  need_rest: (
    <>
      <Rect x={8} y={30} width={7} height={46} rx={3} fill={C.purple} />
      <Rect x={8} y={58} width={84} height={8} rx={3} fill={C.purple} />
      <Rect x={86} y={58} width={6} height={18} rx={3} fill={C.purple} />
      <Rect x={15} y={47} width={77} height={13} rx={5} fill={C.mattress} />
      <Path d="M18 47C18 38 40 38 40 47Z" fill={C.pillow} />
      <G stroke={C.zzz} strokeWidth={3} fill="none" {...ROUND}>
        <Path d="M50 30H57L50 37H57M62 20H71L62 29H71M76 6H87L76 17H87" />
      </G>
    </>
  ),
  other: (
    <>
      <Path
        d="M50 12C73 12 89 24 89 39C89 54 73 65 50 65C44 65 38 64 33 62L19 71L23 56C15 51 11 45 11 39C11 24 27 12 50 12Z"
        fill={C.bubble}
      />
      <Circle cx={36} cy={39} r={4.5} fill={C.dots} />
      <Circle cx={50} cy={39} r={4.5} fill={C.dots} />
      <Circle cx={64} cy={39} r={4.5} fill={C.dots} />
    </>
  ),
};

export function BarrierIcon({ barrier, width }: { barrier: Barrier; width: number }) {
  return (
    <Decorative>
      <Svg
        testID={`barrier-icon-${barrier}`}
        width={width}
        height={width * 0.8}
        viewBox="0 0 100 80"
      >
        {DRAWINGS[barrier]}
      </Svg>
    </Decorative>
  );
}
