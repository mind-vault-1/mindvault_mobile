import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeProvider } from "../theme/ThemeProvider";
import { OnboardingScreen } from "./OnboardingScreen";
import { STORAGE_KEYS } from "../services/storage";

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

const mockNavigation = {
  navigate: jest.fn(),
};

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNavigation,
}));

const ONBOARDING_KEY = `${STORAGE_KEYS.catalogFilters}:onboarding`;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

function renderOnboarding() {
  const screen = render(
    <ThemeProvider>
      <OnboardingScreen />
    </ThemeProvider>
  );

  return { screen, mockNavigation };
}

describe("OnboardingScreen", () => {
  it("renders all slides with the first slide active", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    expect(screen.getByText("Payment-protected digital resources on Stellar. Access knowledge with confidence.")).toBeTruthy();
  });

  it("moves to next slide when Next button is pressed", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    const nextButton = screen.getByText("Next");
    fireEvent.press(nextButton);

    await waitFor(() => {
      expect(screen.getByText("What is USDC?")).toBeTruthy();
    });
  });

  it("cycles through all slides with Next button", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    // Slide 1 to 2
    fireEvent.press(screen.getByText("Next"));
    await waitFor(() => {
      expect(screen.getByText("What is USDC?")).toBeTruthy();
    });

    // Slide 2 to 3
    fireEvent.press(screen.getByText("Next"));
    await waitFor(() => {
      expect(screen.getByText("Testnet Only")).toBeTruthy();
    });

    // Slide 3 to 4
    fireEvent.press(screen.getByText("Next"));
    await waitFor(() => {
      expect(screen.getByText("Start Browsing")).toBeTruthy();
    });
  });

  it("shows Get Started button on last slide", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    // Skip to last slide
    fireEvent.press(screen.getByText("Next"));
    fireEvent.press(screen.getByText("Next"));
    fireEvent.press(screen.getByText("Next"));

    await waitFor(() => {
      expect(screen.getByText("Get Started")).toBeTruthy();
    });
  });

  it("navigates to Catalog when Get Started is pressed", async () => {
    const { screen, mockNavigation } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    // Skip to last slide
    fireEvent.press(screen.getByText("Next"));
    fireEvent.press(screen.getByText("Next"));
    fireEvent.press(screen.getByText("Next"));

    await waitFor(() => {
      expect(screen.getByText("Get Started")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Get Started"));

    await waitFor(() => {
      expect(mockNavigation.navigate).toHaveBeenCalledWith("Catalog");
    });
  });

  it("navigates to Catalog when Skip is pressed", async () => {
    const { screen, mockNavigation } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    const skipButton = screen.getByText("Skip");
    fireEvent.press(skipButton);

    await waitFor(() => {
      expect(mockNavigation.navigate).toHaveBeenCalledWith("Catalog");
    });
  });

  it("saves onboarding state to AsyncStorage when finished", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Skip"));

    await waitFor(async () => {
      const completed = await AsyncStorage.getItem(ONBOARDING_KEY);
      expect(completed).toBe("true");
    });
  });

  it("renders all slide icons", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("🏦")).toBeTruthy();
    });

    expect(screen.getByText("💵")).toBeTruthy();
    expect(screen.getByText("🧪")).toBeTruthy();
    expect(screen.getByText("🚀")).toBeTruthy();
  });

  it("displays progress dots for each slide", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    const dots = screen.getAllByLabelText(/Slide \d of 4/);
    expect(dots).toHaveLength(4);
    expect(dots[0].props.accessibilityState.selected).toBe(true);
  });

  it("allows skipping from any slide", async () => {
    const { screen, mockNavigation } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    // Move to middle slide
    fireEvent.press(screen.getByText("Next"));
    await waitFor(() => {
      expect(screen.getByText("What is USDC?")).toBeTruthy();
    });

    // Skip from middle
    fireEvent.press(screen.getByText("Skip"));

    await waitFor(() => {
      expect(mockNavigation.navigate).toHaveBeenCalledWith("Catalog");
    });
  });

  it("renders slide descriptions", async () => {
    const { screen } = renderOnboarding();

    await waitFor(() => {
      expect(screen.getByText("Welcome to MindVault")).toBeTruthy();
    });

    expect(
      screen.getByText("Payment-protected digital resources on Stellar. Access knowledge with confidence.")
    ).toBeTruthy();

    fireEvent.press(screen.getByText("Next"));
    await waitFor(() => {
      expect(
        screen.getByText(
          "USDC is a stablecoin on Stellar. It's backed 1:1 by US dollars and helps you pay for resources securely."
        )
      ).toBeTruthy();
    });
  });
});
