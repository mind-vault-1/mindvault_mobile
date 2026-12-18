import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeProvider } from "../theme/ThemeProvider";
import { PublisherGettingStarted } from "./PublisherGettingStarted";

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

function renderChecklist() {
  const onOpenStep = jest.fn();

  const screen = render(
    <ThemeProvider>
      <PublisherGettingStarted onOpenStep={onOpenStep} />
    </ThemeProvider>
  );

  return { screen, onOpenStep };
}

describe("PublisherGettingStarted", () => {
  it("renders all steps with pending state initially", async () => {
    const { screen } = renderChecklist();

    await waitFor(() => {
      expect(screen.getByText("Getting Started")).toBeTruthy();
    });

    expect(screen.getByText("Generate API Key")).toBeTruthy();
    expect(screen.getByText("Publish First Resource")).toBeTruthy();
    expect(screen.getByText("Set Pricing")).toBeTruthy();
    expect(screen.getByText("Verify Content")).toBeTruthy();
  });

  it("displays progress text with 0 completed steps", async () => {
    const { screen } = renderChecklist();

    await waitFor(() => {
      expect(screen.getByText("0 of 4 complete")).toBeTruthy();
    });
  });

  it("calls onOpenStep with correct step ID when step is tapped", async () => {
    const { screen, onOpenStep } = renderChecklist();

    await waitFor(() => {
      expect(screen.getByText("Generate API Key")).toBeTruthy();
    });

    const apiKeyStep = screen.getByText("Generate API Key");
    fireEvent.press(apiKeyStep);

    expect(onOpenStep).toHaveBeenCalledWith("api-key");
  });

  it("calls onOpenStep for each step with correct IDs", async () => {
    const { screen, onOpenStep } = renderChecklist();

    await waitFor(() => {
      expect(screen.getByText("Getting Started")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Publish First Resource"));
    fireEvent.press(screen.getByText("Set Pricing"));
    fireEvent.press(screen.getByText("Verify Content"));

    expect(onOpenStep).toHaveBeenCalledWith("first-resource");
    expect(onOpenStep).toHaveBeenCalledWith("pricing");
    expect(onOpenStep).toHaveBeenCalledWith("verification");
  });

  it("hides the card when dismiss button is pressed", async () => {
    const { screen } = renderChecklist();

    await waitFor(() => {
      expect(screen.getByText("Getting Started")).toBeTruthy();
    });

    const dismissButton = screen.getByText("✕");
    fireEvent.press(dismissButton);

    await waitFor(() => {
      expect(screen.queryByText("Getting Started")).toBeNull();
    });
  });

  it("saves hidden state to AsyncStorage when dismissed", async () => {
    const { screen } = renderChecklist();

    await waitFor(() => {
      expect(screen.getByText("Getting Started")).toBeTruthy();
    });

    const dismissButton = screen.getByText("✕");
    fireEvent.press(dismissButton);

    await waitFor(async () => {
      const hidden = await AsyncStorage.getItem("@mindvault_publisher_checklist_hidden");
      expect(hidden).toBe("true");
    });
  });

  it("renders step descriptions", async () => {
    const { screen } = renderChecklist();

    await waitFor(() => {
      expect(screen.getByText("Getting Started")).toBeTruthy();
    });

    expect(screen.getByText("Create your publisher API key from the admin dashboard")).toBeTruthy();
    expect(screen.getByText("Upload your first digital resource to the catalog")).toBeTruthy();
    expect(screen.getByText("Configure pricing for your resources")).toBeTruthy();
    expect(screen.getByText("Get your resources verified by the platform")).toBeTruthy();
  });

  it("renders all 4 steps with correct numbering", async () => {
    const { screen } = renderChecklist();

    await waitFor(() => {
      expect(screen.getByText("Getting Started")).toBeTruthy();
    });

    const numbers = screen.getAllByText(/^[1-4]$/);
    expect(numbers.length).toBeGreaterThanOrEqual(4);
  });
});
