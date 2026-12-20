import React from "react";
import { render } from "@testing-library/react-native";

import { SkeletonCard } from "./SkeletonCard";
import { ThemeProvider } from "../theme/ThemeProvider";

function renderCard(layout?: "card" | "list") {
  return render(
    <ThemeProvider>
      <SkeletonCard layout={layout} />
    </ThemeProvider>,
  );
}

describe("SkeletonCard", () => {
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
});
