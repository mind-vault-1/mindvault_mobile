import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { EmptyState } from "./EmptyState";

jest.mock("../theme/ThemeProvider", () => {
  const colors = new Proxy({}, { get: () => "#000000" });
  return {
    useAppTheme: () => ({ colors, shared: { button: {}, buttonText: {} } }),
  };
});

describe("EmptyState", () => {
  it("shows the title and body without a button", () => {
    const screen = render(<EmptyState title="Nothing yet" body="Publish a resource." />);

    expect(screen.getByText("Nothing yet")).toBeTruthy();
    expect(screen.getByText("Publish a resource.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("calls onAction from a button named by actionLabel", () => {
    const onAction = jest.fn();
    const screen = render(
      <EmptyState title="No matches" body="Try again." actionLabel="Clear" onAction={onAction} />,
    );

    fireEvent.press(screen.getByRole("button", { name: "Clear" }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("hides the button when only a label or only a handler is given", () => {
    const labelOnly = render(<EmptyState title="t" body="b" actionLabel="Clear" />);
    expect(labelOnly.queryByRole("button")).toBeNull();

    const handlerOnly = render(<EmptyState title="t" body="b" onAction={jest.fn()} />);
    expect(handlerOnly.queryByRole("button")).toBeNull();
  });
});
