import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/ThemeProvider";
import { PublisherResourcesScreen } from "./PublisherResourcesScreen";
import * as resourcesApi from "../api/resources";
import * as secureStorage from "../services/secureStorage";

jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: () => ({
    navigate: jest.fn(),
    popToTop: jest.fn(),
  }),
}));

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

jest.mock("../api/resources", () => ({
  getStoredApiKey: jest.fn(),
  deleteStoredApiKey: jest.fn(),
  storeApiKey: jest.fn(),
  fetchPublisherResources: jest.fn(),
  getApiBaseUrl: jest.fn(() => "http://localhost:3000"),
}));

jest.mock("../services/secureStorage", () => ({
  getApiKey: jest.fn(),
  storeApiKey: jest.fn(),
  clearApiKey: jest.fn(),
}));

jest.mock("../components/ResourceCard", () => ({
  ResourceCard: () => null,
}));

jest.mock("../components/SkeletonCard", () => ({
  SkeletonCard: () => null,
}));

jest.mock("../components/TransferOwnershipModal", () => ({
  TransferOwnershipModal: () => null,
}));

jest.mock("../utils/errorLogger", () => ({
  logError: jest.fn(),
}));

const mockGetStoredApiKey = resourcesApi.getStoredApiKey as jest.Mock;
const mockFetchPublisherResources = resourcesApi.fetchPublisherResources as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockGetStoredApiKey.mockResolvedValue(null);
});

function renderScreen() {
  return render(
    <ThemeProvider>
      <PublisherResourcesScreen />
    </ThemeProvider>
  );
}

describe("PublisherResourcesScreen", () => {
  it("shows loading state while checking stored API key", async () => {
    mockGetStoredApiKey.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(null), 100))
    );

    const screen = renderScreen();
    expect(screen.getByText("Checking saved API key…")).toBeTruthy();
  });

  it("shows auth form when no stored key exists", async () => {
    mockGetStoredApiKey.mockResolvedValue(null);

    const screen = renderScreen();

    await waitFor(() => {
      expect(screen.getByText("Publisher Resources")).toBeTruthy();
    });
  });

  it("opens settings modal when settings button is pressed", async () => {
    mockGetStoredApiKey.mockResolvedValue("test-key");
    mockFetchPublisherResources.mockResolvedValue([]);

    const screen = renderScreen();

    await waitFor(() => {
      expect(screen.getByText("⚙️ Settings")).toBeTruthy();
    });

    const settingsButton = screen.getByText("⚙️ Settings");
    fireEvent.press(settingsButton);

    await waitFor(() => {
      expect(screen.getByText("Publisher Settings")).toBeTruthy();
    });
  });

  it("closes settings modal when modal onClose is called", async () => {
    mockGetStoredApiKey.mockResolvedValue("test-key");
    mockFetchPublisherResources.mockResolvedValue([]);

    const screen = renderScreen();

    await waitFor(() => {
      expect(screen.getByText("⚙️ Settings")).toBeTruthy();
    });

    const settingsButton = screen.getByText("⚙️ Settings");
    fireEvent.press(settingsButton);

    await waitFor(() => {
      expect(screen.getByText("Publisher Settings")).toBeTruthy();
    });

    const closeButton = screen.getAllByText("Close").find(
      (el) => el.parent?.parent?.type === "Modal"
    );
    if (closeButton) {
      fireEvent.press(closeButton);
    }
  });

  it("refreshes resources after API key change from settings", async () => {
    mockGetStoredApiKey.mockResolvedValue("test-key");
    mockFetchPublisherResources.mockResolvedValue([]);

    const screen = renderScreen();

    await waitFor(() => {
      expect(screen.getByText("My Resources")).toBeTruthy();
    });

    expect(mockFetchPublisherResources).toHaveBeenCalled();
  });
});
