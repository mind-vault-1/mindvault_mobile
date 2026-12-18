import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ThemeProvider } from "../theme/ThemeProvider";
import { PublisherGettingStarted } from "./PublisherGettingStarted";
import { CHECKLIST_DISMISSED_KEY } from "../services/onboarding";
import type { Resource } from "../types";

jest.mock("../utils/errorLogger", () => ({
  logError: jest.fn(),
}));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

function createMockResource(overrides?: Partial<Resource>): Resource {
  return {
    id: "test-resource",
    title: "Test Resource",
    publisherName: "Test Publisher",
    walletAddress: "test-address",
    resourceType: "file",
    accessUrl: "https://example.com/resource",
    price: "10.00",
    verificationStatus: "pending",
    onchainStatus: "none",
    listed: true,
    ...overrides,
  };
}

function renderChecklist(
  hasApiKey: boolean = false,
  resources: Resource[] = []
) {
  const onOpenStep = jest.fn();

  const screen = render(
    <ThemeProvider>
      <PublisherGettingStarted
        hasApiKey={hasApiKey}
        resources={resources}
        onOpenStep={onOpenStep}
      />
    </ThemeProvider>
  );

  return { screen, onOpenStep };
}

describe("PublisherGettingStarted", () => {
  it("renders all steps when checklist is not complete", async () => {
    const { screen } = renderChecklist(false, []);

    await waitFor(() => {
      expect(screen.getByText(/Getting started/)).toBeTruthy();
    });

    expect(screen.getByText("Create your publisher account")).toBeTruthy();
    expect(screen.getByText("Publish your first resource")).toBeTruthy();
    expect(screen.getByText("Get a resource verified")).toBeTruthy();
    expect(screen.getByText("Register a verified resource on-chain")).toBeTruthy();
  });

  it("displays progress count correctly", async () => {
    const { screen } = renderChecklist(false, []);

    await waitFor(() => {
      expect(screen.getByText(/Getting started \(0\/4\)/)).toBeTruthy();
    });
  });

  it("marks step done when API key is set", async () => {
    const { screen } = renderChecklist(true, []);

    await waitFor(() => {
      expect(screen.getByText(/Getting started \(1\/4\)/)).toBeTruthy();
    });

    expect(screen.getByText("Create your publisher account")).toBeTruthy();
  });

  it("marks step done when resource is published", async () => {
    const resource = createMockResource();
    const { screen } = renderChecklist(false, [resource]);

    await waitFor(() => {
      expect(screen.getByText(/Getting started \(1\/4\)/)).toBeTruthy();
    });
  });

  it("marks step done when resource is verified", async () => {
    const resource = createMockResource({ verificationStatus: "verified" });
    const { screen } = renderChecklist(false, [resource]);

    await waitFor(() => {
      expect(screen.getByText(/Getting started \(2\/4\)/)).toBeTruthy();
    });
  });

  it("marks step done when resource is registered on-chain", async () => {
    const resource = createMockResource({
      verificationStatus: "verified",
      onchainStatus: "registered",
    });
    const { screen } = renderChecklist(false, [resource]);

    await waitFor(() => {
      expect(screen.getByText(/Getting started \(3\/4\)/)).toBeTruthy();
    });
  });

  it("hides checklist when all steps are complete", async () => {
    const resource = createMockResource({
      verificationStatus: "verified",
      onchainStatus: "registered",
    });
    const { screen } = renderChecklist(true, [resource]);

    await waitFor(() => {
      expect(screen.queryByText(/Getting started/)).toBeNull();
    });
  });

  it("calls onOpenStep with correct step when step is tapped", async () => {
    const { screen, onOpenStep } = renderChecklist(false, []);

    await waitFor(() => {
      expect(screen.getByText("Create your publisher account")).toBeTruthy();
    });

    const stepButton = screen.getByText("Create your publisher account");
    fireEvent.press(stepButton);

    expect(onOpenStep).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "signup",
        done: false,
      })
    );
  });

  it("calls onOpenStep for each step with correct data", async () => {
    const { screen, onOpenStep } = renderChecklist(false, []);

    await waitFor(() => {
      expect(screen.getByText(/Getting started/)).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Publish your first resource"));
    expect(onOpenStep).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "publish",
        done: false,
      })
    );

    fireEvent.press(screen.getByText("Get a resource verified"));
    expect(onOpenStep).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "verify",
        done: false,
      })
    );

    fireEvent.press(screen.getByText("Register a verified resource on-chain"));
    expect(onOpenStep).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "register",
        done: false,
      })
    );
  });

  it("hides checklist when dismissed", async () => {
    const { screen } = renderChecklist(false, []);

    await waitFor(() => {
      expect(screen.getByText(/Getting started/)).toBeTruthy();
    });

    const dismissButton = screen.getByText("Dismiss");
    fireEvent.press(dismissButton);

    await waitFor(() => {
      expect(screen.queryByText(/Getting started/)).toBeNull();
    });
  });

  it("saves dismissed state to AsyncStorage", async () => {
    const { screen } = renderChecklist(false, []);

    await waitFor(() => {
      expect(screen.getByText(/Getting started/)).toBeTruthy();
    });

    const dismissButton = screen.getByText("Dismiss");
    fireEvent.press(dismissButton);

    await waitFor(async () => {
      const dismissed = await AsyncStorage.getItem(CHECKLIST_DISMISSED_KEY);
      expect(dismissed).toBe("true");
    });
  });

  it("displays correct progress when multiple steps are done", async () => {
    const resource = createMockResource({ verificationStatus: "verified" });
    const { screen } = renderChecklist(true, [resource]);

    await waitFor(() => {
      expect(screen.getByText(/Getting started \(3\/4\)/)).toBeTruthy();
    });
  });

  it("renders steps with correct accessibility roles", async () => {
    const { screen } = renderChecklist(false, []);

    await waitFor(() => {
      expect(screen.getByText("Create your publisher account")).toBeTruthy();
    });

    const stepButtons = screen.getAllByRole("button");
    expect(stepButtons.length).toBeGreaterThan(0);
  });

  it("renders with testID for testing", async () => {
    const { screen } = renderChecklist(false, []);

    await waitFor(() => {
      expect(screen.getByTestId("publisher-getting-started")).toBeTruthy();
    });
  });

  it("disables done steps from being pressed", async () => {
    const resource = createMockResource();
    const { screen, onOpenStep } = renderChecklist(true, [resource]);

    await waitFor(() => {
      expect(screen.getByText(/Getting started \(2\/4\)/)).toBeTruthy();
    });

    // A done step is disabled and must not call onOpenStep.
    const doneStep = screen.getByText("Create your publisher account");
    fireEvent.press(doneStep);

    expect(onOpenStep).not.toHaveBeenCalled();
  });

  it("includes resource reference in verify step when available", async () => {
    const resource = createMockResource();
    const { screen, onOpenStep } = renderChecklist(false, [resource]);

    await waitFor(() => {
      expect(screen.getByText("Get a resource verified")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Get a resource verified"));

    expect(onOpenStep).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "verify",
        resource: expect.any(Object),
      })
    );
  });
});
