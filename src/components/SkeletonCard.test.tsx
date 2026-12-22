import React from "react";
import { Animated } from "react-native";
import { render } from "@testing-library/react-native";

import { SkeletonCard } from "./SkeletonCard";
import { ThemeProvider } from "../theme/ThemeProvider";

const mockUseReducedMotion = jest.fn();
jest.mock("../hooks/useReducedMotion", () => ({
  useReducedMotion: () => mockUseReducedMotion(),
}));

function renderCard(layout?: "card" | "list") {
  return render(
    <ThemeProvider>
      <SkeletonCard layout={layout} />
    </ThemeProvider>,
  );
}

describe("SkeletonCard", () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    mockUseReducedMotion.mockReturnValue(false);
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

  it("shows a static placeholder when reduced motion is enabled", () => {
    mockUseReducedMotion.mockReturnValue(true);
    const loop = jest.spyOn(Animated, "loop");

    const screen = renderCard();

    expect(screen.getByTestId("skeleton-card")).toBeTruthy();
    expect(loop).not.toHaveBeenCalled();
  });

  it("animates by default when reduced motion is disabled", () => {
    mockUseReducedMotion.mockReturnValue(false);
    const loop = jest.spyOn(Animated, "loop");

    const screen = renderCard();

    expect(screen.getByTestId("skeleton-card")).toBeTruthy();
    expect(loop).toHaveBeenCalledTimes(1);
  });
});
