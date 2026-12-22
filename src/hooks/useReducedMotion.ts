import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * Returns whether the user has requested reduced motion, and listens for
 * changes while the component is mounted.
 */
export function useReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    let active = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((isReduced) => {
        if (active) setReducedMotion(isReduced);
      })
      .catch(() => {
        // Keep the default (animation on) if the platform cannot answer.
      });

    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (isReduced) => {
        if (active) setReducedMotion(isReduced);
      }
    );

    return () => {
      active = false;
      listener.remove();
    };
  }, []);

  return reducedMotion;
}
