import React from "react";
import { Linking, Text } from "react-native";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";

import { createLinkingOptions } from "./linking";
import {
  PublisherProfileButton,
  RootNavigator,
  ScreenFallback,
  type RootStackParamList,
} from "./navigation";

// Screens are stubbed so the test exercises routing, not network or storage.
// The navigator and linking config are the real ones.
jest.mock("./screens/CatalogScreen", () => {
  const { Text } = require("react-native");
  return { CatalogScreen: () => <Text>catalog-screen</Text> };
});
jest.mock("./screens/ResourceDetailScreen", () => {
  const { Text } = require("react-native");
  return {
    ResourceDetailScreen: ({ route }: any) => (
      <Text>detail-screen:{route.params.resourceId}</Text>
    ),
  };
});
for (const name of [
  "ScannerScreen",
  "SettingsScreen",
  "DevSignerScreen",
  "PublisherResourcesScreen",
  "PublisherProfileScreen",
  "PublisherAnalyticsScreen",
  "PurchaseHistoryScreen",
]) {
  jest.doMock(`./screens/${name}`, () => ({ [name]: () => null }));
}

const API_HOST = "https://api.mindvault.app";

async function renderAppAt(initialUrl: string | null) {
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue(initialUrl);
  const screen = render(
    <NavigationContainer linking={createLinkingOptions(API_HOST)}>
      <RootNavigator showOnboarding={false} />
    </NavigationContainer>
  );
  await act(async () => {
    await Promise.resolve();
  });
  return screen;
}

afterEach(() => jest.restoreAllMocks());

describe("navigation with deep links", () => {
  it("opens the catalog when there is no link", async () => {
    const screen = await renderAppAt(null);
    await waitFor(() => expect(screen.getByText("catalog-screen")).toBeTruthy());
    expect(screen.queryByText(/detail-screen/)).toBeNull();
  });

  it("opens the detail screen for a custom-scheme link", async () => {
    const screen = await renderAppAt("mindvault://resources/abc123");
    await waitFor(() => expect(screen.getByText("detail-screen:abc123")).toBeTruthy());
  });

  it("opens the detail screen for an HTTPS link on the API host", async () => {
    const screen = await renderAppAt(`${API_HOST}/resources/xyz789`);
    await waitFor(() => expect(screen.getByText("detail-screen:xyz789")).toBeTruthy());
  });

  it.each([
    ["an unknown custom-scheme path", "mindvault://nothing/here"],
    ["a resources link with no id", "mindvault://resources/"],
    ["an unknown path on the API host", `${API_HOST}/pricing`],
  ])("falls back to the catalog for %s", async (_label, url) => {
    const screen = await renderAppAt(url);
    await waitFor(() => expect(screen.getByText("catalog-screen")).toBeTruthy());
    expect(screen.queryByText(/detail-screen/)).toBeNull();
  });
});

describe("navigation fallback and platform screens", () => {
  it("shows a progress bar and loading text while a screen loads", () => {
    const screen = render(
      <NavigationContainer>
        <ScreenFallback />
      </NavigationContainer>,
    );

    expect(screen.getByRole("progressbar", { name: "Loading screen" })).toBeTruthy();
    expect(screen.getByText("Loading…")).toBeTruthy();
  });

  it("includes DevSigner in development", async () => {
    const navRef = createNavigationContainerRef<RootStackParamList>();
    render(
      <NavigationContainer ref={navRef}>
        <RootNavigator showOnboarding={false} />
      </NavigationContainer>,
    );
    await waitFor(() => expect(navRef.isReady()).toBe(true));

    expect(navRef.getRootState()?.routeNames).toContain("DevSigner");
  });

  it("omits DevSigner in production", async () => {
    const globals = globalThis as { __DEV__?: boolean };
    const previousDev = globals.__DEV__;
    globals.__DEV__ = false;
    try {
      const navRef = createNavigationContainerRef<RootStackParamList>();
      render(
        <NavigationContainer ref={navRef}>
          <RootNavigator showOnboarding={false} />
        </NavigationContainer>,
      );
      await waitFor(() => expect(navRef.isReady()).toBe(true));

      expect(navRef.getRootState()?.routeNames).not.toContain("DevSigner");
    } finally {
      globals.__DEV__ = previousDev;
    }
  });

  it("opens the publisher profile from the header action", async () => {
    const Stack = createNativeStackNavigator();
    const screen = render(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="Home" component={PublisherProfileButton} />
          <Stack.Screen name="PublisherProfile">
            {() => <Text>profile-screen</Text>}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>,
    );

    fireEvent.press(screen.getByRole("button", { name: "Publisher profile" }));

    await waitFor(() => expect(screen.getByText("profile-screen")).toBeTruthy());
  });
});
