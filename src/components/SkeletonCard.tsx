import { useEffect, useMemo, useRef } from "react";
import { Animated, StyleSheet, View, useWindowDimensions } from "react-native";
import { useAppTheme } from "../theme/ThemeProvider";
import { useReducedMotion } from "../hooks/useReducedMotion";
import type { ThemeColors } from "../theme";

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    bone: {
      backgroundColor: colors.border,
    },
    badges: {
      flexDirection: "row",
      gap: 6,
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 4,
    },
    listRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    listContent: {
      flex: 1,
      gap: 6,
    },
  });
}

function Bone({
  width,
  height = 14,
  style,
  fontScale,
}: {
  width: number | `${number}%`;
  height?: number;
  style: ReturnType<typeof createStyles>["bone"];
  fontScale: number;
}) {
  const scaledHeight = Math.ceil(height * fontScale);
  return <View style={[style, { width, height: scaledHeight, borderRadius: scaledHeight / 2 }]} />;
}

export type SkeletonCardLayout = "card" | "list";

interface SkeletonCardProps {
  layout?: SkeletonCardLayout;
}

export function SkeletonCard({ layout = "card" }: SkeletonCardProps = {}) {
  const { colors, shared } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const animatedOpacity = useRef(new Animated.Value(0.6)).current;
  const reducedMotion = useReducedMotion();

  // When reduced motion is enabled, use static opacity to avoid animation
  const opacity = reducedMotion ? 0.6 : animatedOpacity;

  useEffect(() => {
    if (reducedMotion) {
      // When reduced motion is enabled, don't animate
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(animatedOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(animatedOpacity, { toValue: 0.4, duration: 600, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [animatedOpacity, reducedMotion]);

  if (layout === "list") {
    return (
      <Animated.View
        testID="skeleton-card-list"
        accessibilityLabel="Loading content"
        style={[shared.card, styles.listRow, { opacity }]}
      >
        <Bone width={56} height={56} style={styles.bone} fontScale={fontScale} />
        <View style={styles.listContent}>
          <Bone width="70%" height={16} style={styles.bone} fontScale={fontScale} />
          <Bone width="45%" height={12} style={styles.bone} fontScale={fontScale} />
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      testID="skeleton-card"
      accessibilityLabel="Loading content"
      style={[shared.card, { opacity }]}
    >
      <Bone width="60%" height={16} style={styles.bone} fontScale={fontScale} />
      <Bone width="40%" style={styles.bone} fontScale={fontScale} />
      <Bone width="50%" height={12} style={styles.bone} fontScale={fontScale} />
      <View style={styles.badges}>
        <Bone width={70} height={22} style={styles.bone} fontScale={fontScale} />
        <Bone width={80} height={22} style={styles.bone} fontScale={fontScale} />
      </View>
      <View style={styles.footer}>
        <Bone width={80} height={15} style={styles.bone} fontScale={fontScale} />
        <Bone width={72} height={36} style={styles.bone} fontScale={fontScale} />
      </View>
      <Bone width="100%" height={36} style={styles.bone} fontScale={fontScale} />
    </Animated.View>
  );
}
