import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../theme/ThemeProvider";
import type { ThemeColors } from "../theme";

interface ErrorBannerProps {
  message: string;
  onRetry?: () => void;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.dangerBg,
      backgroundColor: colors.dangerBg,
      padding: 12,
      gap: 8,
    },
    message: {
      color: colors.onDangerBg,
      fontSize: 14,
    },
    retryButton: {
      alignSelf: "flex-start",
      borderRadius: 8,
      backgroundColor: colors.dangerBg,
      paddingHorizontal: 12,
      paddingVertical: 8,
      minHeight: 44,
      minWidth: 44,
      justifyContent: "center",
      alignItems: "center",
    },
    retryText: {
      color: colors.onDangerBg,
      fontWeight: "600",
      fontSize: 13,
    },
  });
}

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.container}>
      <Text accessibilityRole="alert" style={styles.message}>
        {message}
      </Text>
      {onRetry ? (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retryButton}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
