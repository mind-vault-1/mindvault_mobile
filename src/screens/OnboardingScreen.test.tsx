import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeProvider } from "../theme/ThemeProvider";
import { OnboardingScreen } from "./OnboardingScreen";

jest.mock("react-native-safe-area-context", () => {
  const inset = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
    SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
    useSafeAreaInsets: () => inset,
    SafeAreaInsetsContext: {
      Consumer: ({ children }: { children: (value: typeof inset) => React.ReactNode }) =>
        children(inset),
    },
  };
});

jest.mock("expo-status-bar", () => ({
  StatusBar: () => null,
}));

beforeEach(async () => {
  await AsyncStorage.clear();
});

function renderOnboarding() {
  const mockNavigation = {
    reset: jest.fn(),
    navigate: jest.fn(),
  } as any;

  const screen = render(
    <ThemeProvider>
      <OnboardingScreen navigation={mockNavigation} />
    </ThemeProvider>
  );

  return { screen, mockNavigation };
}

describe("OnboardingScreen", () => {
  it("renders all slides and first slide is active", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    expect(screen.getByText("Discover and access verified digital resources")).toBeTruthy();
  });

  it("moves to next slide when Next button is pressed", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    const nextButton = screen.getByText("Next");
    fireEvent.press(nextButton);

    await waitFor(() => {
      expect(screen.getByText("Browse Resources")).toBeTruthy();
    });
  });

  it("shows Get Started button on last slide", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    const nextButton = screen.getByText("Next");
    fireEvent.press(nextButton);

    await waitFor(() => {
      expect(screen.getByText("Browse Resources")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Next"));

    await waitFor(() => {
      expect(screen.getByText("Manage Your Access")).toBeTruthy();
      expect(screen.getByText("Get Started")).toBeTruthy();
    });
  });

  it("opens Catalog screen when Get Started is pressed", async () => {
    const { screen, mockNavigation } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Next"));
    fireEvent.press(screen.getByText("Next"));

    await waitFor(() => {
      expect(screen.getByText("Get Started")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Get Started"));

    await waitFor(() => {
      expect(mockNavigation.reset).toHaveBeenCalledWith({
        index: 0,
        routes: [{ name: "Catalog" }],
      });
    });
  });

  it("opens Catalog screen when Skip is pressed", async () => {
    const { screen, mockNavigation } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    const skipButton = screen.getByText("Skip");
    fireEvent.press(skipButton);

    await waitFor(() => {
      expect(mockNavigation.reset).toHaveBeenCalledWith({
        index: 0,
        routes: [{ name: "Catalog" }],
      });
    });
  });

  it("saves onboarding state to AsyncStorage when finished", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Skip"));

    await waitFor(async () => {
      const completed = await AsyncStorage.getItem("@mindvault_onboarding_completed");
      expect(completed).toBe("true");
    });
  });

  it("displays error when onboarding save fails", async () => {
    jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("Storage error"));

    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Skip"));

    await waitFor(() => {
      expect(screen.getByText("Storage error")).toBeTruthy();
    });
  });
});
