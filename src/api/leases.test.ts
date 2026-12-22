import { fetchLeaseStatus, quoteLease, buyLease, leaseTierLabel, leaseTierSeconds, type LeaseQuote } from "./leases";

jest.mock("@stellar/stellar-sdk", () => ({
  Keypair: { fromSecret: jest.fn(() => ({ publicKey: () => "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7" })) },
  TransactionBuilder: { fromXDR: jest.fn() },
  contract: { AssembledTransaction: { build: jest.fn() }, basicNodeSigner: jest.fn() },
  nativeToScVal: jest.fn(() => ({})),
  rpc: {
    Server: jest.fn(() => ({
      getLatestLedger: jest.fn().mockResolvedValue({ sequence: 100 }),
      sendTransaction: jest.fn(),
    })),
    Api: { isSimulationError: jest.fn(), isSimulationRestore: jest.fn() },
  },
}));

describe("quoteLease", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("requests the lease quote endpoint with the correct tier", async () => {
    const quote: LeaseQuote = {
      resourceId: "res-123",
      tier: 1,
      creator: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
      price: "12500000",
    };
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => quote,
    });
    global.fetch = fetchMock as unknown as typeof global.fetch;

    const result = await quoteLease("res-123", 1);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/resources/res-123/lease/quote?tier=1"),
      expect.objectContaining({ headers: { "Content-Type": "application/json" } })
    );
    expect(result).toEqual(quote);
  });

  it("surfaces server error messages", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: "Resource not found" }),
      text: async () => JSON.stringify({ error: "Resource not found" }),
      headers: { get: () => "application/json" },
    });
    global.fetch = fetchMock as unknown as typeof global.fetch;

    await expect(quoteLease("missing", 0)).rejects.toThrow("Resource not found");
  });

  it("returns a clear error when quote response is missing", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
    global.fetch = fetchMock as unknown as typeof global.fetch;

    await expect(quoteLease("res-123", 0)).rejects.toThrow(
      "The server returned an unexpected response."
    );
  });

  it("rejects a quote with invalid fields", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ resourceId: "res-1", price: "10" }),
    }) as unknown as typeof global.fetch;

    await expect(quoteLease("res-1", 0)).rejects.toThrow(
      "The server returned an unexpected response."
    );
  });

  it("asks the user to try again when the transfer needs a ledger restore", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        resourceId: "res-1",
        tier: 0,
        creator: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
        price: "100",
      }),
    }) as unknown as typeof global.fetch;
    const sdk = jest.requireMock("@stellar/stellar-sdk") as {
      contract: { AssembledTransaction: { build: jest.Mock } };
      rpc: { Api: { isSimulationError: jest.Mock; isSimulationRestore: jest.Mock } };
    };
    sdk.contract.AssembledTransaction.build.mockResolvedValueOnce({ simulation: { restore: true } });
    sdk.rpc.Api.isSimulationError.mockReturnValue(false);
    sdk.rpc.Api.isSimulationRestore.mockReturnValue(true);

    await expect(buyLease("res-1", 0, "SSECRET", jest.fn())).rejects.toThrow(
      "USDC transfer needs ledger restore; try again later"
    );
  });
});

describe("leaseTierLabel", () => {
  it("returns correct labels for each tier", () => {
    expect(leaseTierLabel(0)).toBe("Hour");
    expect(leaseTierLabel(1)).toBe("Day");
    expect(leaseTierLabel(2)).toBe("Week");
  });
});

describe("leaseTierSeconds", () => {
  it("returns correct durations", () => {
    expect(leaseTierSeconds(0)).toBe(3600);
    expect(leaseTierSeconds(1)).toBe(86400);
    expect(leaseTierSeconds(2)).toBe(604800);
  });
});

describe("fetchLeaseStatus", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("fetches active lease status with expiry", async () => {
    const futureDate = new Date(Date.now() + 3600000).toISOString();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        hasActiveLease: true,
        state: "Active",
        expiresAt: futureDate,
        tier: 0,
      }),
    });

    const status = await fetchLeaseStatus("res-1", "GHOLDER");
    expect(status.hasActiveLease).toBe(true);
    expect(status.state).toBe("Active");
    expect(status.expiresAt).toBe(futureDate);
  });

  it("returns None state on 404 or fetch failure", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
    });

    const status = await fetchLeaseStatus("res-2");
    expect(status.hasActiveLease).toBe(false);
    expect(status.state).toBe("None");
  });

  it("treats a failed status request as no active lease", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("Network error"));

    const status = await fetchLeaseStatus("res-3");
    expect(status.hasActiveLease).toBe(false);
    expect(status.state).toBe("None");
    expect(status.expiresAt).toBeNull();
  });

  it("returns None state when response has no valid data", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    });

    const status = await fetchLeaseStatus("res-4");
    expect(status.hasActiveLease).toBe(false);
    expect(status.state).toBe("None");
  });
});