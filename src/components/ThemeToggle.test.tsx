import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { ThemeProvider, useAppTheme } from "../theme/ThemeProvider";
import { ThemeToggle } from "./ThemeToggle";

function CurrentTheme() {
  const { themeMode } = useAppTheme();
  return <React.Fragment>{themeMode}</React.Fragment>;
}

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
      <CurrentTheme />
    </ThemeProvider>,
  );
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe("ThemeToggle", () => {
  it("shows the three options with accessible buttons", () => {
    const screen = renderToggle();
    for (const label of ["Light theme", "Dark theme", "System theme"]) {
      const button = screen.getByRole("button", { name: label });
      expect(button).toBeTruthy();
    }
  });

  it("marks the current theme as selected", () => {
    const screen = renderToggle();
    expect(
      screen.getByRole("button", { name: "System theme" }).props.accessibilityState,
    ).toEqual({ selected: true });
    expect(
      screen.getByRole("button", { name: "Dark theme" }).props.accessibilityState,
    ).toEqual({ selected: false });
  });

  it("changes the theme when an option is pressed", async () => {
    const screen = renderToggle();
    fireEvent.press(screen.getByRole("button", { name: "Dark theme" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Dark theme" }).props.accessibilityState).toEqual(
        expect.objectContaining({ selected: true }),
      ),
    );
    expect(await AsyncStorage.getItem("@mindvault_theme_mode")).toBe("dark");
  });
});
