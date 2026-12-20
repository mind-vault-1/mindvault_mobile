import React from "react";
import { Text } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";

import { ErrorBoundary } from "./ErrorBoundary";
import { ThemeProvider } from "../theme/ThemeProvider";
import { clearErrorLog, getErrorLog } from "../utils/errorLogger";

jest.mock("expo-clipboard", () => ({
  setStringAsync: jest.fn(() => Promise.resolve()),
}));

let shouldThrow = true;

function Bomb() {
  if (shouldThrow) throw new Error("Test explosion");
  return <Text>Recovered content</Text>;
}

function renderBoundary() {
  return render(
    <ThemeProvider>
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    </ThemeProvider>,
  );
}

let consoleError: jest.SpyInstance;

beforeEach(() => {
  shouldThrow = true;
  clearErrorLog();
  consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("ErrorBoundary", () => {
  it("shows the fallback when a child throws", () => {
    const screen = renderBoundary();
    expect(screen.getByText("Something went wrong")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy error details" })).toBeTruthy();
  });

  it("logs the error with the app.render context", () => {
    renderBoundary();
    expect(getErrorLog()).toContain("Test explosion");
    expect(getErrorLog()).toContain("app.render");
  });

  it("resets the boundary and renders the child again on Try again", async () => {
    const screen = renderBoundary();
    expect(screen.getByText("Something went wrong")).toBeTruthy();

    shouldThrow = false;
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(screen.getByText("Recovered content")).toBeTruthy());
    expect(screen.queryByText("Something went wrong")).toBeNull();
  });
});
