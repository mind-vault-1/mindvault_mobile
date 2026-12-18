import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  FlatList,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { spacing } from "../theme";
import type { ThemeColors } from "../theme";
import { useAppTheme } from "../theme/ThemeProvider";

interface ChecklistStep {
  id: string;
  title: string;
  description: string;
}

const STEPS: ChecklistStep[] = [
  {
    id: "api-key",
    title: "Generate API Key",
    description: "Create your publisher API key from the admin dashboard",
  },
  {
    id: "first-resource",
    title: "Publish First Resource",
    description: "Upload your first digital resource to the catalog",
  },
  {
    id: "pricing",
    title: "Set Pricing",
    description: "Configure pricing for your resources",
  },
  {
    id: "verification",
    title: "Verify Content",
    description: "Get your resources verified by the platform",
  },
];

const HIDDEN_STATE_KEY = "@mindvault_publisher_checklist_hidden";

interface PublisherGettingStartedProps {
  onOpenStep: (stepId: string) => void;
}

interface StepStatus {
  [key: string]: boolean;
}

export function PublisherGettingStarted({ onOpenStep }: PublisherGettingStartedProps) {
  const { colors, shared, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [completedSteps, setCompletedSteps] = useState<StepStatus>({});
  const [isHidden, setIsHidden] = useState(false);

  const handleStepPress = useCallback(
    (stepId: string) => {
      onOpenStep(stepId);
    },
    [onOpenStep]
  );

  const handleDismiss = useCallback(async () => {
    try {
      await AsyncStorage.setItem(HIDDEN_STATE_KEY, "true");
      setIsHidden(true);
    } catch (err) {
      console.error("Failed to save hidden state", err);
    }
  }, []);

  if (isHidden) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={[typography.title, styles.title]}>
          Getting Started
        </Text>
        <Pressable onPress={handleDismiss} style={styles.dismissButton}>
          <Text style={styles.dismissButtonText}>✕</Text>
        </Pressable>
      </View>

      <FlatList
        data={STEPS}
        scrollEnabled={false}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => {
          const isCompleted = completedSteps[item.id] ?? false;

          return (
            <Pressable
              onPress={() => handleStepPress(item.id)}
              style={({ pressed }) => [
                styles.step,
                pressed && styles.stepPressed,
              ]}
            >
              <View style={styles.stepNumber}>
                <Text
                  style={[
                    styles.stepNumberText,
                    isCompleted && styles.completedStepNumber,
                  ]}
                >
                  {isCompleted ? "✓" : index + 1}
                </Text>
              </View>

              <View style={styles.stepContent}>
                <Text style={[typography.subtitle, styles.stepTitle]}>
                  {item.title}
                </Text>
                <Text style={styles.stepDescription}>{item.description}</Text>
              </View>

              <View
                style={[
                  styles.statusIndicator,
                  isCompleted && styles.completedIndicator,
                ]}
              />
            </Pressable>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      <View style={styles.footer}>
        <Text style={styles.progressText}>
          {Object.values(completedSteps).filter(Boolean).length} of {STEPS.length} complete
        </Text>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.lg,
      marginHorizontal: spacing.lg,
      marginVertical: spacing.md,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: spacing.md,
    },
    title: {
      flex: 1,
      fontSize: 18,
      fontWeight: "700",
    },
    dismissButton: {
      width: 32,
      height: 32,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 16,
      backgroundColor: colors.neutralBg,
    },
    dismissButtonText: {
      fontSize: 18,
      color: colors.text,
      fontWeight: "600",
    },
    step: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: spacing.md,
      paddingVertical: spacing.md,
    },
    stepPressed: {
      opacity: 0.6,
    },
    stepNumber: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.primaryMuted,
      justifyContent: "center",
      alignItems: "center",
      flexShrink: 0,
    },
    stepNumberText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.primary,
    },
    completedStepNumber: {
      color: colors.onPrimary,
    },
    stepContent: {
      flex: 1,
      gap: spacing.xs,
    },
    stepTitle: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.text,
    },
    stepDescription: {
      fontSize: 13,
      color: colors.textSubtle,
    },
    statusIndicator: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
      marginTop: spacing.sm,
      flexShrink: 0,
    },
    completedIndicator: {
      backgroundColor: colors.primary,
    },
    separator: {
      height: 1,
      backgroundColor: colors.border,
    },
    footer: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    progressText: {
      fontSize: 12,
      color: colors.textSubtle,
      textAlign: "center",
    },
  });
}
