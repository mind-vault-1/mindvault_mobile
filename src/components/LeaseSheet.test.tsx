import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Keypair } from "@stellar/stellar-sdk";

import { LeaseSheet } from "./LeaseSheet";
import { quoteLease, buyLease, fetchLeaseStatus, type LeaseQuote } from "../api/leases";
import { getPublicKey } from "../services/wallet";
import type { Resource } from "../types";

jest.mock("../api/leases", () => ({
  ...jest.requireActual("../api/leases"),
  quoteLease: jest.fn(),
  fetchLeaseStatus: jest.fn(),
  buyLease: jest.fn(),
}));

jest.mock("../services/wallet", () => ({ getPublicKey: jest.fn() }));

jest.mock("../components/SignTransactionSheet", () => {
  const RN = jest.requireActual("react-native");
  return {
    SignTransactionSheet: ({ visible, onCancel, onSigned, sign }: any) => {
      if (!visible) return null;
      return (
        <RN.View testID="sign-transaction-sheet">
          <RN.Text testID="sign-sheet-title">Sign Transaction Sheet</RN.Text>
          <RN.Pressable
            testID="mock-sign-btn"
            onPress={async () => {
              if (sign) {
                try {
                  const result = await sign("S-test-secret");
                  await onSigned?.(result ?? "SIGNED_XDR");
                } catch {
                  // ignore
                }
              } else {
                await onSigned?.("SIGNED_XDR");
              }
            }}
          />
          <RN.Pressable testID="mock-sign-cancel" onPress={onCancel} />
        </RN.View>
      );
    },
  };
});

jest.mock("../theme/ThemeProvider", () => {
  const colors = {
    primary: "#6366f1",
    primaryMuted: "#e0e7ff",
    surface: "#ffffff",
    border: "#e2e8f0",
    text: "#0f172a",
    textMuted: "#64748b",
    textSubtle: "#94a3b8",
    danger: "#ef4444",
    dangerBg: "#fee2e2",
    success: "#22c55e",
    successBg: "#dcfce7",
    warning: "#f59e0b",
    warningBg: "#fef3c7",
    neutralBg: "#f1f5f9",
    background: "#ffffff",
  };
  return {
    useAppTheme: () => ({
      colors,
      colorScheme: "light",
      shared: {
        screen: {},
        card: {},
        badge: {},
        badgeText: {},
        button: {},
        buttonText: {},
        primaryButton: {},
        primaryButtonText: {},
      },
      typography: {
        title: {},
        subtitle: {},
        heading: {},
        body: {},
        caption: {},
        price: {},
        cardTitle: {},
      },
    }),
  };
});

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const mockedQuoteLease = quoteLease as jest.MockedFunction<typeof quoteLease>;
const mockedBuyLease = buyLease as jest.MockedFunction<typeof buyLease>;
const mockedFetchLeaseStatus = jest.mocked(fetchLeaseStatus);
const leaseHolder = "GHOLDER";

function createResource(overrides: Partial<Resource> = {}): Resource {
  return {
    id: "res-123",
    title: "Test Resource",
    price: "5.00",
    resourceType: "file",
    publisherName: "Alice",
    walletAddress: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
    verificationStatus: "verified",
    onchainStatus: "none",
    listed: true,
    accessUrl: "https://example.com/file",
    ...overrides,
  };
}

describe("LeaseSheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getPublicKey).mockResolvedValue(leaseHolder);
    mockedFetchLeaseStatus.mockResolvedValue({ hasActiveLease: false, state: "None", expiresAt: null });
  });

  it("renders three tier options without a renewal action when there is no lease", async () => {
    mockedQuoteLease.mockResolvedValue({
      resourceId: "res-123",
      tier: 0,
      creator: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
      price: "1000000",
    });

    const onClose = jest.fn();
    const onLeasePurchased = jest.fn();

    render(
      <LeaseSheet
        visible
        resource={createResource()}
        price="5.00"
        onClose={onClose}
        onLeasePurchased={onLeasePurchased}
      />
    );

    await act(async () => {});

    expect(mockedFetchLeaseStatus).toHaveBeenCalledWith("res-123", leaseHolder);

    expect(screen.getByText("Rent Test Resource")).toBeTruthy();
    expect(screen.getByText("Hour")).toBeTruthy();
    expect(screen.getByText("Day")).toBeTruthy();
    expect(screen.getByText("Week")).toBeTruthy();
    expect(screen.queryByText("Fetching lease quote…")).toBeNull();
    expect(screen.queryByText("Renew")).toBeNull();
  });

  it("fetches quote when a tier is selected", async () => {
    const quote: LeaseQuote = {
      resourceId: "res-123",
      tier: 1,
      creator: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
      price: "25000000",
    };
    mockedQuoteLease.mockResolvedValue(quote);

    const onClose = jest.fn();
    const onLeasePurchased = jest.fn();

    const { getByText, getByLabelText } = render(
      <LeaseSheet
        visible={true}
        resource={createResource()}
        price="5.00"
        onClose={onClose}
        onLeasePurchased={onLeasePurchased}
      />
    );

    fireEvent.press(getByLabelText("Select Day lease"));

    await waitFor(() => {
      expect(mockedQuoteLease).toHaveBeenCalledWith("res-123", 1);
    });

    await waitFor(() => {
      expect(getByText("Day")).toBeTruthy();
      expect(getByText("2.50 USDC")).toBeTruthy();
    });
  });

  it("shows error when quote fails", async () => {
    mockedQuoteLease.mockRejectedValue(new Error("Resource not found"));

    const onClose = jest.fn();
    const onLeasePurchased = jest.fn();

    const { getByText, getByLabelText, queryByText } = render(
      <LeaseSheet
        visible={true}
        resource={createResource()}
        price="5.00"
        onClose={onClose}
        onLeasePurchased={onLeasePurchased}
      />
    );

    fireEvent.press(getByLabelText("Select Hour lease"));

    await waitFor(() => {
      expect(getByText("Resource not found")).toBeTruthy();
    });

    // Retry button should work
    fireEvent.press(getByText("Try Again"));
    await waitFor(() => {
      expect(queryByText("Resource not found")).toBeNull();
      expect(getByText("Hour")).toBeTruthy();
    });
  });

  it("opens SignTransactionSheet on confirm and completes purchase", async () => {
    const quote: LeaseQuote = {
      resourceId: "res-123",
      tier: 1,
      creator: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
      price: "25000000",
    };
    mockedQuoteLease.mockResolvedValue(quote);

    mockedBuyLease.mockResolvedValue({
      resourceId: "res-123",
      tier: 1,
      state: "Pending",
      expiresAt: null,
      txHash: "abc123def456",
    });

    const onClose = jest.fn();
    const onLeasePurchased = jest.fn();

    const { getByText, getByLabelText, getByTestId } = render(
      <LeaseSheet
        visible={true}
        resource={createResource()}
        price="5.00"
        onClose={onClose}
        onLeasePurchased={onLeasePurchased}
      />
    );

    // Select tier
    fireEvent.press(getByLabelText("Select Day lease"));
    await waitFor(() => expect(getByText("2.50 USDC")).toBeTruthy());

    // Confirm
    fireEvent.press(getByText("Confirm & Pay"));

    // SignTransactionSheet should be visible
    await waitFor(() => expect(getByTestId("sign-transaction-sheet")).toBeTruthy());

    // Simulate signing
    fireEvent.press(getByTestId("mock-sign-btn"));

    await waitFor(() => {
      expect(onLeasePurchased).toHaveBeenCalledWith({
        tier: 1,
        txHash: "abc123def456",
      });
    });

    await waitFor(() => expect(getByText("Lease Purchased")).toBeTruthy());
  });

  it("quotes the current tier but blocks payment for an active lease", async () => {
    const resource = createResource();

    mockedFetchLeaseStatus.mockResolvedValue({ hasActiveLease: true, state: "Active", expiresAt: null, tier: 2 });
    mockedQuoteLease.mockResolvedValue({ resourceId: resource.id, tier: 2, creator: resource.walletAddress, price: "37500000" });

    render(
      <LeaseSheet
        visible
        resource={resource}
        price="5.00"
        onClose={jest.fn()}
        onLeasePurchased={jest.fn()}
      />
    );

    const renew = await screen.findByRole("button", { name: "Renew" });
    expect(screen.queryByLabelText("Select Hour lease")).toBeNull();
    expect(mockedQuoteLease).not.toHaveBeenCalled();
    fireEvent.press(renew);
    expect(mockedQuoteLease).toHaveBeenCalledWith(resource.id, 2);
    expect(await screen.findByText("3.75 USDC")).toBeTruthy();
    expect(screen.getByText(/payment for an active lease renewal is unavailable/i)).toBeTruthy();
    expect(screen.queryByText("Confirm & Pay")).toBeNull();
    expect(mockedBuyLease).not.toHaveBeenCalled();
  });

  it("renews an expired Hour lease using a new quote", async () => {
    const resource = createResource();
    const onLeasePurchased = jest.fn();
    const tier = 0;

    mockedFetchLeaseStatus.mockResolvedValue({ hasActiveLease: false, state: "Expired", expiresAt: null, tier });
    mockedQuoteLease.mockResolvedValue({ resourceId: resource.id, tier, creator: resource.walletAddress, price: "37500000" });
    mockedBuyLease.mockResolvedValue({ resourceId: resource.id, tier, state: "Pending", expiresAt: null, txHash: "renewal-tx" });
    jest.mocked(Keypair.fromSecret).mockReturnValue({ publicKey: () => leaseHolder } as Keypair);

    render(
      <LeaseSheet
        visible
        resource={resource}
        price="5.00"
        onClose={jest.fn()}
        onLeasePurchased={onLeasePurchased}
      />
    );

    const renew = await screen.findByRole("button", { name: "Renew" });
    expect(mockedFetchLeaseStatus).toHaveBeenCalledWith(resource.id, leaseHolder);
    expect(mockedQuoteLease).not.toHaveBeenCalled();
    fireEvent.press(renew);
    expect(mockedQuoteLease).toHaveBeenCalledWith(resource.id, tier);
    expect(await screen.findByText("3.75 USDC")).toBeTruthy();

    fireEvent.press(screen.getByText("Confirm & Pay"));
    fireEvent.press(await screen.findByTestId("mock-sign-btn"));

    expect(await screen.findByText("Lease Renewal Submitted")).toBeTruthy();
    expect(mockedBuyLease).toHaveBeenCalledWith(resource.id, tier, "S-test-secret", expect.any(Function));
    expect(onLeasePurchased).toHaveBeenCalledWith({ tier, txHash: "renewal-tx" });
  });

  it("uses the buy error and cancel flow when renewing", async () => {
    const resource = createResource();
    const onClose = jest.fn();
    const onLeasePurchased = jest.fn();

    mockedFetchLeaseStatus.mockResolvedValue({ hasActiveLease: false, state: "Expired", expiresAt: null, tier: 1 });
    mockedQuoteLease
      .mockRejectedValueOnce(new Error("Quote unavailable"))
      .mockResolvedValueOnce({ resourceId: resource.id, tier: 1, creator: resource.walletAddress, price: "20000000" });
    jest.mocked(Keypair.fromSecret).mockReturnValue({ publicKey: () => "GOTHERHOLDER" } as Keypair);

    render(
      <LeaseSheet
        visible
        resource={resource}
        price="5.00"
        onClose={onClose}
        onLeasePurchased={onLeasePurchased}
      />
    );

    fireEvent.press(await screen.findByRole("button", { name: "Renew" }));
    expect(await screen.findByText("Quote unavailable")).toBeTruthy();

    fireEvent.press(screen.getByRole("button", { name: "Try Again" }));
    fireEvent.press(screen.getByRole("button", { name: "Renew" }));
    expect(mockedQuoteLease).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("2.00 USDC")).toBeTruthy();

    fireEvent.press(screen.getByText("Confirm & Pay"));
    fireEvent.press(await screen.findByTestId("mock-sign-btn"));
    expect(await screen.findByText("Use the wallet key for the current lease to renew it.")).toBeTruthy();
    expect(mockedBuyLease).not.toHaveBeenCalled();

    fireEvent.press(screen.getByRole("button", { name: "Try Again" }));
    fireEvent.press(screen.getByText("Confirm & Pay"));
    fireEvent.press(await screen.findByTestId("mock-sign-cancel"));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockedBuyLease).not.toHaveBeenCalled();
    expect(onLeasePurchased).not.toHaveBeenCalled();
  });

  it("does not charge if the expired lease becomes active before signing", async () => {
    const resource = createResource();

    mockedFetchLeaseStatus
      .mockResolvedValueOnce({ hasActiveLease: false, state: "Expired", expiresAt: null, tier: 1 })
      .mockResolvedValueOnce({ hasActiveLease: true, state: "Active", expiresAt: null, tier: 1 });
    mockedQuoteLease.mockResolvedValue({ resourceId: resource.id, tier: 1, creator: resource.walletAddress, price: "20000000" });
    jest.mocked(Keypair.fromSecret).mockReturnValue({ publicKey: () => leaseHolder } as Keypair);

    render(
      <LeaseSheet
        visible
        resource={resource}
        price="5.00"
        onClose={jest.fn()}
        onLeasePurchased={jest.fn()}
      />
    );

    fireEvent.press(await screen.findByRole("button", { name: "Renew" }));
    fireEvent.press(await screen.findByText("Confirm & Pay"));
    fireEvent.press(await screen.findByTestId("mock-sign-btn"));

    expect(await screen.findByText(/payment for an active lease renewal is unavailable/i)).toBeTruthy();
    expect(mockedBuyLease).not.toHaveBeenCalled();
  });

  it("calls onClose when close button is pressed", async () => {
    mockedQuoteLease.mockResolvedValue({
      resourceId: "res-123",
      tier: 0,
      creator: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
      price: "1000000",
    });

    const onClose = jest.fn();
    const onLeasePurchased = jest.fn();

    const { getByText, unmount } = render(
      <LeaseSheet
        visible={true}
        resource={createResource()}
        price="5.00"
        onClose={onClose}
        onLeasePurchased={onLeasePurchased}
      />
    );

    fireEvent.press(getByText("✕"));
    expect(onClose).toHaveBeenCalled();
    unmount();
  });
});
