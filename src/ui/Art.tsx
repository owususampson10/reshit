import { Image, View, type ImageSourcePropType } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Decorative } from "./Decorative";
import { useDesignScale } from "./scale";
import { useTheme } from "./theme";
import { colors, type ColorName } from "./tokens";

// Shapes traced from the screen designs, and where each picture sits on its
// shape. All numbers are design pixels.

type Piece = {
  width: number;
  height: number;
  shape?: {
    path: string;
    color: ColorName;
    /** Goes dark with the app. Left out where a person has dark hair. */
    themed?: boolean;
  };
  image: {
    source: ImageSourcePropType;
    left: number;
    top: number;
    width: number;
    aspectRatio: number;
  };
};

const REST = require("../../assets/illustrations/rest.webp");
const REST_RATIO = 1203 / 925;

const PIECES = {
  now: {
    width: 290,
    height: 160,
    shape: {
      path: "M0 160C18 118 52 116 66 72C86 14 150 -2 215 0C252 1 278 14 290 28V160Z",
      color: "primary-tint-strong",
    },
    image: {
      source: REST,
      left: 34,
      top: 4,
      width: 276,
      aspectRatio: REST_RATIO,
    },
  },
  reflection: {
    width: 232,
    height: 226,
    shape: {
      path: "M6 60C34 60 40 48 56 28C84 -8 150 -6 184 16C214 36 220 60 232 92V226H0Z",
      color: "primary-tint-strong",
    },
    image: {
      source: REST,
      left: -36,
      top: 30,
      width: 300,
      aspectRatio: REST_RATIO,
    },
  },
  settings: {
    width: 244,
    height: 168,
    shape: {
      path: "M0 100C20 78 50 80 74 70C92 60 92 34 112 14C140 -8 190 -2 216 18C234 34 236 60 244 74V168H0Z",
      color: "primary-tint-strong",
      themed: true,
    },
    image: {
      source: require("../../assets/illustrations/plant-books.webp"),
      left: 74,
      top: 10,
      width: 140,
      aspectRatio: 888 / 1003,
    },
  },
  task: {
    width: 190,
    height: 147,
    shape: {
      path: "M0 147C4 118 22 112 52 100C84 88 70 52 92 28C116 4 150 0 190 0V147Z",
      color: "pink",
      themed: true,
    },
    image: {
      source: require("../../assets/illustrations/laptop-books.webp"),
      left: 36,
      top: 26,
      width: 153,
      aspectRatio: 1160 / 917,
    },
  },
  writing: {
    width: 404,
    height: 196,
    shape: {
      path: "M0 120C0 70 14 34 66 26C110 18 140 46 190 22C232 2 290 6 320 14C360 24 404 60 404 130C404 168 400 188 384 196H20C6 190 0 160 0 120Z",
      color: "sun",
    },
    image: {
      source: require("../../assets/illustrations/writing.webp"),
      left: 41,
      top: 0,
      width: 322,
      aspectRatio: 1217 / 740,
    },
  },
  // 05_First_Action.png: the same scene as "writing", smaller, on a rounder blob.
  doable: {
    width: 404,
    height: 186,
    shape: {
      path: "M7 120C7 82 34 54 96 48C150 43 190 60 236 56C290 51 330 42 364 66C392 86 398 122 396 152C394 176 384 186 364 186H44C20 186 7 158 7 120Z",
      color: "sun",
    },
    image: {
      source: require("../../assets/illustrations/writing.webp"),
      left: 22,
      top: 0,
      width: 312,
      aspectRatio: 1217 / 740,
    },
  },
  barrier: {
    width: 404,
    height: 168,
    shape: {
      path: "M0 46C24 16 84 8 146 12C214 16 262 0 322 6C372 12 404 38 404 78V168H0Z",
      color: "sun",
    },
    image: {
      source: require("../../assets/illustrations/thinking.webp"),
      left: 52,
      top: -6,
      width: 300,
      aspectRatio: 1220 / 824,
    },
  },
  // 07_Action_Mode.png: the thinking scene on a sun blob, cut off by the title.
  focus: {
    width: 404,
    height: 222,
    shape: {
      path: "M0 222V110C10 74 40 60 70 46C110 28 140 6 190 4C250 2 300 20 340 46C380 70 404 100 404 136V222Z",
      color: "sun",
    },
    image: {
      source: require("../../assets/illustrations/thinking.webp"),
      left: 34,
      top: 0,
      width: 330,
      aspectRatio: 1220 / 824,
    },
  },
  // 08_Outcome.png: the tea break on a mint blob, under the top bar.
  outcome: {
    width: 384,
    height: 196,
    shape: {
      path: "M0 196V122C0 98 14 88 38 86C78 82 100 62 130 42C170 14 232 -2 292 8C342 16 384 42 384 84V196Z",
      color: "primary-tint-strong",
      themed: true,
    },
    image: {
      source: REST,
      left: 70,
      top: 2,
      width: 300,
      aspectRatio: REST_RATIO,
    },
  },
  // 06_Cue.png: the same person, larger, on a pale teal hill.
  cue: {
    width: 404,
    height: 174,
    shape: {
      path: "M0 174V150C0 110 20 92 50 90C75 88 92 86 105 80C130 60 160 20 200 8C240 -4 290 0 330 20C375 42 404 70 404 110V174Z",
      color: "primary-tint-strong",
      themed: true,
    },
    image: {
      source: REST,
      left: 83,
      top: 0,
      width: 277,
      aspectRatio: REST_RATIO,
    },
  },
  // 11_Support_Level.png: the thinking scene on a wide sun blob. The picture
  // stretches the person sideways; this keeps her shape and widens the blob.
  support: {
    width: 404,
    height: 180,
    shape: {
      path: "M8 177C4 150 8 120 30 95C60 60 110 32 170 28C230 24 300 22 345 45C380 63 398 90 398 120C398 150 394 170 390 177Z",
      color: "sun",
    },
    image: {
      source: require("../../assets/illustrations/thinking.webp"),
      left: 68,
      top: 3,
      width: 262,
      aspectRatio: 1220 / 824,
    },
  },
  thinking: {
    width: 404,
    height: 273,
    image: {
      source: require("../../assets/illustrations/thinking.webp"),
      left: 0,
      top: 0,
      width: 404,
      aspectRatio: 1220 / 824,
    },
  },
} satisfies Record<string, Piece>;

type Props = { name: keyof typeof PIECES; shrink?: number };

export function Art({ name, shrink = 1 }: Props) {
  const scale = useDesignScale() * shrink;
  const theme = useTheme();
  const { width, height, shape, image }: Piece = PIECES[name];
  const palette = shape?.themed ? theme.colors : colors.light;

  return (
    <Decorative>
      <View
        testID={`art-${name}`}
        className="overflow-hidden"
        style={{ width: width * scale, height: height * scale }}
      >
        {shape ? (
          <View className="absolute inset-0">
            <Svg
              width="100%"
              height="100%"
              viewBox={`0 0 ${width} ${height}`}
            >
              <Path d={shape.path} fill={palette[shape.color]} />
            </Svg>
          </View>
        ) : null}
        <Image
          testID={`picture-${name}`}
          source={image.source}
          accessible={false}
          resizeMode="contain"
          style={{
            position: "absolute",
            left: image.left * scale,
            top: image.top * scale,
            width: image.width * scale,
            height: (image.width / image.aspectRatio) * scale,
          }}
        />
      </View>
    </Decorative>
  );
}
