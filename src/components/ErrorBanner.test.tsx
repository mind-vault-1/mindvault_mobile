import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { ErrorBanner } from "./ErrorBanner";

jest.mock("../theme/ThemeProvider", () => {
  const colors = new Proxy({}, { get: () => "#000000" });
  return {
    useAppTheme: () => ({ colors, shared: { button: {}, buttonText: {} } }),
  };
});

describe("ErrorBanner", () => {
  it("announces the message as an alert", () => {
    const screen = render(<ErrorBanner message="Network unavailable" />);

    expect(screen.getByText("Network unavailable").props.accessibilityRole).toBe("alert");
  });

  it("calls onRetry when the Retry button is pressed", () => {
    const onRetry = jest.fn();
    const screen = render(<ErrorBanner message="Failed" onRetry={onRetry} />);

    fireEvent.press(screen.getByRole("button", { name: "Retry" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("has no Retry button without a retry handler", () => {
    const screen = render(<ErrorBanner message="Failed" />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("Retry")).toBeNull();
  });
});
