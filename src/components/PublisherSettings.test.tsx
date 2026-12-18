import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/ThemeProvider";
import { PublisherSettings } from "./PublisherSettings";
import * as secureStorage from "../services/secureStorage";

jest.mock("../services/secureStorage", () => ({
  getApiKey: jest.fn(),
  storeApiKey: jest.fn(),
  clearApiKey: jest.fn(),
}));

const mockGetApiKey = secureStorage.getApiKey as jest.Mock;
const mockStoreApiKey = secureStorage.storeApiKey as jest.Mock;
const mockClearApiKey = secureStorage.clearApiKey as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockGetApiKey.mockResolvedValue(null);
  mockStoreApiKey.mockResolvedValue(undefined);
  mockClearApiKey.mockResolvedValue(undefined);
});

function renderSettings(visible: boolean = true) {
  const onClose = jest.fn();
  const onApiKeySet = jest.fn();

  const screen = render(
    <ThemeProvider>
      <PublisherSettings visible={visible} onClose={onClose} onApiKeySet={onApiKeySet} />
    </ThemeProvider>
  );

  return { screen, onClose, onApiKeySet };
}

describe("PublisherSettings", () => {
  it("saves a new API key successfully", async () => {
    const { screen, onClose, onApiKeySet } = renderSettings();

    const input = screen.getByPlaceholderText("Enter your API key");
    fireEvent.changeText(input, "test-api-key-123");

    const saveButton = screen.getByText("Save API Key");
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(mockStoreApiKey).toHaveBeenCalledWith("test-api-key-123");
    });

    await waitFor(() => {
      expect(onApiKeySet).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("displays an error when saving an empty key", async () => {
    const { screen } = renderSettings();

    const input = screen.getByPlaceholderText("Enter your API key");
    fireEvent.changeText(input, "");

    const saveButton = screen.getByText("Save API Key");
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(screen.getByText("API key cannot be empty")).toBeTruthy();
    });

    expect(mockStoreApiKey).not.toHaveBeenCalled();
  });

  it("displays an error when save fails", async () => {
    mockStoreApiKey.mockRejectedValueOnce(new Error("Storage failed"));

    const { screen } = renderSettings();

    const input = screen.getByPlaceholderText("Enter your API key");
    fireEvent.changeText(input, "test-key");

    const saveButton = screen.getByText("Save API Key");
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(screen.getByText("Storage failed")).toBeTruthy();
    });
  });

  it("clears the API key when it exists", async () => {
    mockGetApiKey.mockResolvedValueOnce("existing-key");

    const { screen, onApiKeySet } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("Clear API Key")).toBeTruthy();
    });

    const clearButton = screen.getByText("Clear API Key");
    fireEvent.press(clearButton);

    await waitFor(() => {
      expect(mockClearApiKey).toHaveBeenCalled();
      expect(onApiKeySet).toHaveBeenCalled();
    });
  });

  it("displays an error when clear fails", async () => {
    mockGetApiKey.mockResolvedValueOnce("existing-key");
    mockClearApiKey.mockRejectedValueOnce(new Error("Clear failed"));

    const { screen } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("Clear API Key")).toBeTruthy();
    });

    const clearButton = screen.getByText("Clear API Key");
    fireEvent.press(clearButton);

    await waitFor(() => {
      expect(screen.getByText("Clear failed")).toBeTruthy();
    });
  });

  it("closes the modal when Close button is pressed", async () => {
    const { screen, onClose } = renderSettings();

    const closeButton = screen.getByText("Close");
    fireEvent.press(closeButton);

    expect(onClose).toHaveBeenCalled();
  });

  it("does not show the Clear API Key button when no key exists", async () => {
    mockGetApiKey.mockResolvedValueOnce(null);

    const { screen } = renderSettings();

    await waitFor(() => {
      expect(screen.queryByText("Clear API Key")).toBeNull();
      expect(screen.getByText("Save API Key")).toBeTruthy();
    });
  });
});
