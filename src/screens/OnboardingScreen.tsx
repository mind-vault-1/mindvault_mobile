import { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";

import type { RootStackParamList } from "../navigation";
import { spacing } from "../theme";
import { useAppTheme } from "../theme/ThemeProvider";

interface OnboardingSlide {
  id: string;
  title: string;
  description: string;
}

const SLIDES: OnboardingSlide[] = [
  {
    id: "1",
    title: "Welcome to MindVault",
    description: "Discover and access verified digital resources",
  },
  {
    id: "2",
    title: "Browse Resources",
    description: "Explore a catalog of verified resources from trusted publishers",
  },
  {
    id: "3",
    title: "Manage Your Access",
    description: "Securely access and manage your purchased resources",
  },
];

const ONBOARDING_COMPLETED_KEY = "@mindvault_onboarding_completed";

interface OnboardingScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, "Catalog">;
}

export function OnboardingScreen({ navigation }: OnboardingScreenProps) {
  const { colors, colorScheme, shared, typography } = useAppTheme();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const styles = useMemo(() => createStyles(colors), [colors]);

  const handleNext = useCallback(() => {
    if (currentIndex < SLIDES.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      handleFinish();
    }
  }, [currentIndex]);

  const handleSkip = useCallback(() => {
    handleFinish();
  }, []);

  const handleFinish = useCallback(async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, "true");
      navigation.reset({
        index: 0,
        routes: [{ name: "Catalog" }],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save onboarding state");
    }
  }, [navigation]);

  const currentSlide = SLIDES[currentIndex];
  const isLastSlide = currentIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={shared.screen} edges={["top", "left", "right"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <View style={styles.container}>
        <FlatList
          data={SLIDES}
          horizontal
          pagingEnabled
          scrollEventThrottle={16}
          scrollEnabled={false}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.slide}>
              <Text style={[typography.title, styles.slideTitle]}>{item.title}</Text>
              <Text style={[typography.subtitle, styles.slideDescription]}>
                {item.description}
              </Text>
            </View>
          )}
          initialScrollIndex={currentIndex}
        />

        {error ? (
          <View style={[styles.errorBanner, { borderColor: colors.danger }]}>
            <Text style={{ color: colors.danger, fontSize: 14 }}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.dots}>
          {SLIDES.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor:
                    index === currentIndex ? colors.primary : colors.border,
                },
              ]}
            />
          ))}
        </View>

        <View style={styles.buttonContainer}>
          <Pressable
            onPress={handleSkip}
            style={({ pressed }) => [
              shared.button,
              styles.secondaryButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.secondaryButtonText}>Skip</Text>
          </Pressable>

          <Pressable
            onPress={handleNext}
            style={({ pressed }) => [
              shared.button,
              shared.primaryButton,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={[shared.buttonText, shared.primaryButtonText]}>
              {isLastSlide ? "Get Started" : "Next"}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "space-between",
      padding: spacing.lg,
    },
    slide: {
      width: 390,
      justifyContent: "center",
      alignItems: "center",
      padding: spacing.lg,
      gap: spacing.md,
    },
    slideTitle: {
      textAlign: "center",
    },
    slideDescription: {
      textAlign: "center",
    },
    dots: {
      flexDirection: "row",
      justifyContent: "center",
      gap: spacing.sm,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    buttonContainer: {
      flexDirection: "row",
      gap: spacing.md,
    },
    secondaryButton: {
      flex: 1,
      backgroundColor: colors.neutralBg,
    },
    secondaryButtonText: {
      color: colors.text,
      fontWeight: "600",
      fontSize: 16,
    },
    errorBanner: {
      borderRadius: 12,
      borderWidth: 1,
      padding: spacing.md,
      marginVertical: spacing.md,
    },
  });
}
