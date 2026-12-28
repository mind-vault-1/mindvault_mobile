import { fetchPayouts } from "./payouts";
import { publisherFetch } from "./resources";

jest.mock("./resources", () => ({ publisherFetch: jest.fn() }));

describe("fetchPayouts", () => {
  it("returns all valid payout kinds in newest-first order", async () => {
    jest.mocked(publisherFetch).mockResolvedValue([
      { id: "p1", paidAt: "2026-01-01T00:00:00Z", amount: "10", asset: "XLM", txHash: "h1", network: "mainnet", kind: "payout" },
      { id: "p2", paidAt: "2026-03-01T00:00:00Z", amount: "2.5", asset: "USDC", txHash: "h2", network: "testnet", kind: "lease" },
      { id: "p3", paidAt: "2026-02-01T00:00:00Z", amount: "0.75", asset: "USDC", txHash: "h3", network: "testnet", kind: "purchase" },
    ]);
    const payouts = await fetchPayouts();
    expect(payouts.map((p) => [p.id, p.kind, p.amount, p.network])).toEqual([
      ["p2", "lease", "2.5", "testnet"],
      ["p3", "purchase", "0.75", "testnet"],
      ["p1", "payout", "10", "mainnet"],
    ]);
  });

  it("drops malformed rows, defaults unknown kinds and non-string network, and sorts newest first", async () => {
    jest.mocked(publisherFetch).mockResolvedValue([
      null,
      "not-an-object",
      [],
      { id: "", paidAt: "2026-01-01T00:00:00Z", amount: "1", asset: "USDC", txHash: "h0" },
      { id: "a", paidAt: "2026-01-01T00:00:00Z", amount: "1.5", asset: "USDC", txHash: "h1", network: "testnet", kind: "tip" },
      { id: "b", paidAt: "2026-02-01T00:00:00Z", amount: "2", asset: "USDC", txHash: "h2", network: 123, kind: "mystery" },
      { id: "bad", paidAt: "nope", amount: "1", asset: "USDC", txHash: "h3" },
      { id: "bad2", paidAt: "2026-01-01T00:00:00Z", amount: "-1", asset: "USDC", txHash: "h4" },
      { id: "bad3", paidAt: "2026-01-01T00:00:00Z", amount: "1", asset: "", txHash: "h5" },
      { id: "bad4", paidAt: "2026-01-01T00:00:00Z", amount: "1", asset: "USDC", txHash: "" },
    ]);
    const payouts = await fetchPayouts();
    expect(publisherFetch).toHaveBeenCalledWith("/publishers/me/payouts", { method: "GET" }, "Failed to load payouts");
    expect(payouts.map((p) => [p.id, p.kind, p.network])).toEqual([
      ["b", "payout", ""],
      ["a", "tip", "testnet"],
    ]);
  });

  it("returns an empty list for non-array responses", async () => {
    for (const body of [{}, null, undefined, "oops", 42]) {
      jest.mocked(publisherFetch).mockResolvedValue(body);
      expect(await fetchPayouts()).toEqual([]);
    }
  });
});
