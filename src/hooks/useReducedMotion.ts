import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * Hook that returns whether the user has requested reduced motion.
 * Reads AccessibilityInfo.isReduceMotionEnabled and listens for changes.
 */
export function useReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((isReduced) => {
      setReducedMotion(isReduced);
    });

    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (isReduced) => {
        setReducedMotion(isReduced);
      }
    );

    return () => {
      listener.remove();
    };
  }, []);

  return reducedMotion;
}