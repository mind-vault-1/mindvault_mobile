import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/ThemeProvider";
import { PublisherSettings } from "./PublisherSettings";
import * as secureStorage from "../services/secureStorage";
import * as publishersApi from "../api/publishers";

jest.mock("../services/secureStorage", () => ({
  getApiKey: jest.fn(),
  storeApiKey: jest.fn(),
}));

jest.mock("../api/publishers", () => ({
  maskApiKey: jest.fn((key: string) => `${key.slice(0, 4)}****${key.slice(-4)}`),
  rotateApiKey: jest.fn(),
  revokeApiKey: jest.fn(),
}));

const mockGetApiKey = secureStorage.getApiKey as jest.Mock;
const mockStoreApiKey = secureStorage.storeApiKey as jest.Mock;
const mockRotateApiKey = publishersApi.rotateApiKey as jest.Mock;
const mockRevokeApiKey = publishersApi.revokeApiKey as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockGetApiKey.mockResolvedValue(null);
  mockStoreApiKey.mockResolvedValue(undefined);
  mockRotateApiKey.mockResolvedValue("newkey1234567890abcdefgh");
  mockRevokeApiKey.mockResolvedValue(undefined);
});

function renderSettings(visible: boolean = true) {
  const onClose = jest.fn();
  const onApiKeySet = jest.fn();
  const onViewProfile = jest.fn();

  const screen = render(
    <ThemeProvider>
      <PublisherSettings
        visible={visible}
        onClose={onClose}
        onApiKeySet={onApiKeySet}
        onViewProfile={onViewProfile}
      />
    </ThemeProvider>
  );

  return { screen, onClose, onApiKeySet, onViewProfile };
}

describe("PublisherSettings", () => {
  it("saves a new API key successfully", async () => {
    const { screen, onClose, onApiKeySet } = renderSettings();

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Enter your API key")).toBeTruthy();
    });

    const input = screen.getByPlaceholderText("Enter your API key");
    fireEvent.changeText(input, "test-api-key-1234567890ab");

    const saveButton = screen.getByText("Save API Key");
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(mockStoreApiKey).toHaveBeenCalledWith("test-api-key-1234567890ab");
    });

    await waitFor(() => {
      expect(onApiKeySet).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("displays an error when saving an empty key", async () => {
    const { screen } = renderSettings();

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Enter your API key")).toBeTruthy();
    });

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

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Enter your API key")).toBeTruthy();
    });

    const input = screen.getByPlaceholderText("Enter your API key");
    fireEvent.changeText(input, "test-key");

    const saveButton = screen.getByText("Save API Key");
    fireEvent.press(saveButton);

    await waitFor(() => {
      expect(screen.getByText("Storage failed")).toBeTruthy();
    });
  });

  it("shows rotate and revoke buttons when API key exists", async () => {
    mockGetApiKey.mockResolvedValueOnce("test-key-1234567890abcd");

    const { screen } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("Rotate API Key")).toBeTruthy();
    });

    expect(screen.getByText("Revoke API Key")).toBeTruthy();
  });

  it("rotates the API key with confirmation", async () => {
    mockGetApiKey.mockResolvedValueOnce("test-key-1234567890abcd");

    const { screen, onApiKeySet } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("Rotate API Key")).toBeTruthy();
    });

    const rotateButton = screen.getByText("Rotate API Key");
    fireEvent.press(rotateButton);

    await waitFor(() => {
      expect(screen.getByText("Rotate API key?")).toBeTruthy();
    });

    const confirmButton = screen.getByText("Rotate key");
    fireEvent.press(confirmButton);

    await waitFor(() => {
      expect(mockRotateApiKey).toHaveBeenCalled();
      expect(onApiKeySet).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(screen.getByText(/API key rotated/)).toBeTruthy();
    });
  });

  it("revokes the API key with confirmation", async () => {
    mockGetApiKey.mockResolvedValueOnce("test-key-1234567890abcd");

    const { screen, onApiKeySet } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("Revoke API Key")).toBeTruthy();
    });

    const revokeButton = screen.getByText("Revoke API Key");
    fireEvent.press(revokeButton);

    await waitFor(() => {
      expect(screen.getByText("Revoke API key?")).toBeTruthy();
    });

    const confirmButton = screen.getByText("Revoke key");
    fireEvent.press(confirmButton);

    await waitFor(() => {
      expect(mockRevokeApiKey).toHaveBeenCalled();
      expect(onApiKeySet).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(screen.getByText(/API key revoked/)).toBeTruthy();
    });
  });

  it("cancels rotation when cancel is pressed", async () => {
    mockGetApiKey.mockResolvedValueOnce("test-key-1234567890abcd");

    const { screen } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("Rotate API Key")).toBeTruthy();
    });

    const rotateButton = screen.getByText("Rotate API Key");
    fireEvent.press(rotateButton);

    await waitFor(() => {
      expect(screen.getByText("Rotate API key?")).toBeTruthy();
    });

    const cancelButton = screen.getAllByText("Cancel")[0];
    fireEvent.press(cancelButton);

    await waitFor(() => {
      expect(mockRotateApiKey).not.toHaveBeenCalled();
    });
  });

  it("closes the modal when Close button is pressed", async () => {
    const { screen, onClose } = renderSettings();

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Enter your API key")).toBeTruthy();
    });

    const closeButton = screen.getAllByText("Close")[0];
    fireEvent.press(closeButton);

    expect(onClose).toHaveBeenCalled();
  });

  it("displays error when rotate fails", async () => {
    mockGetApiKey.mockResolvedValueOnce("test-key-1234567890abcd");
    mockRotateApiKey.mockRejectedValueOnce(new Error("Rotation failed"));

    const { screen } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("Rotate API Key")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Rotate API Key"));

    await waitFor(() => {
      expect(screen.getByText("Rotate API key?")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Rotate key"));

    await waitFor(() => {
      expect(screen.getByText("Rotation failed")).toBeTruthy();
    });
  });

  it("displays error when revoke fails", async () => {
    mockGetApiKey.mockResolvedValueOnce("test-key-1234567890abcd");
    mockRevokeApiKey.mockRejectedValueOnce(new Error("Revoke failed"));

    const { screen } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("Revoke API Key")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Revoke API Key"));

    await waitFor(() => {
      expect(screen.getByText("Revoke API key?")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("Revoke key"));

    await waitFor(() => {
      expect(screen.getByText("Revoke failed")).toBeTruthy();
    });
  });

  it("shows masked API key when key exists", async () => {
    mockGetApiKey.mockResolvedValueOnce("test-key-1234567890abcd");

    const { screen } = renderSettings();

    await waitFor(() => {
      expect(screen.getByLabelText("Active API key")).toBeTruthy();
    });

    const keyDisplay = screen.getByLabelText("Active API key");
    expect(keyDisplay.children[0]).toBe("test****abcd");
  });

  it("calls onViewProfile when View Profile button is pressed", async () => {
    mockGetApiKey.mockResolvedValueOnce("test-key-1234567890abcd");

    const { screen, onViewProfile } = renderSettings();

    await waitFor(() => {
      expect(screen.getByText("View Profile")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("View Profile"));

    expect(onViewProfile).toHaveBeenCalled();
  });
});
