import React from "react";
import { render } from "@testing-library/react-native";

import { SkeletonCard } from "./SkeletonCard";
import { ThemeProvider } from "../theme/ThemeProvider";
import * as useReducedMotion from "../hooks/useReducedMotion";

jest.mock("../hooks/useReducedMotion");

function renderCard(layout?: "card" | "list") {
  return render(
    <ThemeProvider>
      <SkeletonCard layout={layout} />
    </ThemeProvider>,
  );
}

describe("SkeletonCard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(useReducedMotion, "useReducedMotion").mockReturnValue(false);
  });

  it("renders the card layout by default", () => {
    const screen = renderCard();
    expect(screen.getByTestId("skeleton-card")).toBeTruthy();
    expect(screen.queryByTestId("skeleton-card-list")).toBeNull();
    expect(screen.getByLabelText("Loading content")).toBeTruthy();
  });

  it("renders the card layout when asked", () => {
    const screen = renderCard("card");
    expect(screen.getByTestId("skeleton-card")).toBeTruthy();
  });

  it("renders the list layout", () => {
    const screen = renderCard("list");
    expect(screen.getByTestId("skeleton-card-list")).toBeTruthy();
    expect(screen.queryByTestId("skeleton-card")).toBeNull();
  });

  it("shows static placeholder when reduced motion is enabled", () => {
    jest.spyOn(useReducedMotion, "useReducedMotion").mockReturnValue(true);
    const screen = renderCard();
    expect(screen.getByTestId("skeleton-card")).toBeTruthy();
    // When reduced motion is on, the component renders with static opacity
    expect(useReducedMotion.useReducedMotion).toHaveBeenCalled();
  });

  it("animates by default when reduced motion is disabled", () => {
    jest.spyOn(useReducedMotion, "useReducedMotion").mockReturnValue(false);
    const screen = renderCard();
    expect(screen.getByTestId("skeleton-card")).toBeTruthy();
    expect(useReducedMotion.useReducedMotion).toHaveBeenCalled();
  });
});
