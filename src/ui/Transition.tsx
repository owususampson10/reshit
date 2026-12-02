import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Animated, Easing } from "react-native";

import { FADE_MS } from "./motion";
import { useReduceMotion } from "./useReduceMotion";

type Run = (change: () => void) => void;

const TransitionContext = createContext<Run>((change) => change());

/** Makes a change with a soft fade out and back in, as for the theme. */
export function useTransition(): Run {
  return useContext(TransitionContext);
}

/** How far the screen fades before the change. Not all the way, so it stays calm. */
const FADED = 0.15;
const FILL = { flex: 1 };

export function TransitionProvider({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(1));
  const [fading, setFading] = useState(false);
  const phase = useRef<"idle" | "out" | "in">("idle");
  const pending = useRef<(() => void) | null>(null);

  function fadeBackIn() {
    Animated.timing(opacity, {
      toValue: 1,
      duration: FADE_MS * 1.4,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      phase.current = "idle";
      setFading(false);
    });
  }

  // The React Compiler keeps this stable, so no useCallback.
  function run(change: () => void) {
    // While fading back in, or with Reduce Motion on, the change happens now.
    if (reduce || FADE_MS === 0 || phase.current === "in") {
      change();
      return;
    }
    // While fading out, the latest tap wins.
    pending.current = change;
    if (phase.current === "out") return;

    phase.current = "out";
    setFading(true);
    Animated.timing(opacity, {
      toValue: FADED,
      duration: FADE_MS,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      phase.current = "in";
      const next = pending.current;
      pending.current = null;
      try {
        next?.();
      } catch (error) {
        // The screen stays as it was, and the user can tap again.
        if (__DEV__) console.error("Screen change failed", error);
      }
      // Always fades back in, so the screen never stays dim.
      fadeBackIn();
    });
  }

  return (
    <TransitionContext value={run}>
      <Animated.View
        testID={fading ? "fading" : undefined}
        // A style, not a class: classes don't reach animated views.
        style={[FILL, { opacity }]}
      >
        {children}
      </Animated.View>
    </TransitionContext>
  );
}
