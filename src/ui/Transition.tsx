import { BlurTargetView, BlurView } from "expo-blur";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import { AccessibilityInfo, Animated, Easing, View } from "react-native";

import { FADE_MS } from "./motion";

type Run = (change: () => void) => void;

const TransitionContext = createContext<Run>((change) => change());

/** Changes the screen behind a soft blur: theme switches and tab changes. */
export function useTransition(): Run {
  return useContext(TransitionContext);
}

const FILL = { flex: 1 };

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce, () => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduce,
    );
    return () => sub.remove();
  }, []);
  return reduce;
}

export function TransitionProvider({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  // Android blurs only what sits inside this.
  const target = useRef<ComponentRef<typeof View>>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(false);
  const phase = useRef<"idle" | "in" | "out">("idle");
  const pending = useRef<(() => void) | null>(null);

  function clear() {
    Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_MS * 1.5,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      phase.current = "idle";
      setShown(false);
    });
  }

  // The React Compiler keeps this stable, so no useCallback.
  function run(change: () => void) {
    // While clearing, or with Reduce Motion on, the change happens now.
    if (reduce || FADE_MS === 0 || phase.current === "out") {
      change();
      return;
    }
    // While blurring in, the latest tap wins.
    pending.current = change;
    if (phase.current === "in") return;

    phase.current = "in";
    setShown(true);
    Animated.timing(opacity, {
      toValue: 1,
      duration: FADE_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      phase.current = "out";
      const next = pending.current;
      pending.current = null;
      try {
        next?.();
      } catch (error) {
        // The screen stays as it was, and the user can tap again.
        if (__DEV__) console.error("Screen change failed", error);
      }
      // Always clears, so the screen never stays blurred.
      clear();
    });
  }

  return (
    <TransitionContext value={run}>
      <BlurTargetView ref={target} style={FILL}>
        {children}
      </BlurTargetView>
      {shown ? (
        <Animated.View
          testID="transition-veil"
          aria-hidden
          pointerEvents="none"
          className="absolute inset-0"
          style={{ opacity }}
        >
          <BlurView
            style={FILL}
            intensity={40}
            blurTarget={target}
            blurMethod="dimezisBlurView"
          />
          {/* A light wash, so the change reads as a fade. */}
          <View className="absolute inset-0 bg-bg-screen opacity-40" />
        </Animated.View>
      ) : null}
    </TransitionContext>
  );
}
