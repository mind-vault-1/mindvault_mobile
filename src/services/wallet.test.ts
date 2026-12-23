import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import {
  Keypair,
  Networks,
  TransactionBuilder,
  Operation,
  Asset,
  Account,
} from "@stellar/stellar-sdk";

import { appendAuditLogEntry } from "./auditLog";
import {
  generateWallet,
  getPublicKey,
  importWallet,
  sign,
  signWithBiometrics,
  wipe,
} from "./wallet";

jest.unmock("@stellar/stellar-sdk");
jest.mock("./auditLog", () => ({
  appendAuditLogEntry: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: jest.fn().mockResolvedValue(true),
  isEnrolledAsync: jest.fn().mockResolvedValue(true),
  authenticateAsync: jest.fn().mockResolvedValue({ success: true }),
}));

const store = SecureStore as jest.Mocked<typeof SecureStore>;
const localAuth = LocalAuthentication as jest.Mocked<
  typeof LocalAuthentication
>;
const mockAppendAuditLogEntry = appendAuditLogEntry as jest.MockedFunction<
  typeof appendAuditLogEntry
>;
const walletSecretKey = "mindvault_wallet_secret";
const walletPublicKey = "mindvault_wallet_public";

beforeEach(() => {
  jest.resetAllMocks();
  store.setItemAsync.mockResolvedValue();
  store.deleteItemAsync.mockResolvedValue();
  store.getItemAsync.mockResolvedValue(null);
  localAuth.hasHardwareAsync.mockResolvedValue(true);
  localAuth.isEnrolledAsync.mockResolvedValue(true);
  localAuth.authenticateAsync.mockResolvedValue({ success: true });
  mockAppendAuditLogEntry.mockResolvedValue(undefined);
});

describe("wallet service", () => {
  it("generates a wallet and stores secret and public key securely", async () => {
    const publicKey = await generateWallet();
    expect(publicKey).toMatch(/^G[A-Z2-7]{55}$/);
    expect(store.setItemAsync).toHaveBeenCalledTimes(2);
    expect(store.setItemAsync).toHaveBeenCalledWith(walletPublicKey, publicKey);
    const secret = store.setItemAsync.mock.calls.find(
      ([key]) => key === walletSecretKey,
    )?.[1];
    expect(secret).toMatch(/^S[A-Z2-7]{55}$/);
    expect(publicKey).not.toBe(secret);
  });

  it("validates imported secrets and stores only valid keypairs", async () => {
    const keypair = Keypair.random();
    await expect(importWallet(` ${keypair.secret()} `)).resolves.toBe(
      keypair.publicKey(),
    );
    await expect(importWallet("not-a-secret")).rejects.toThrow(
      /invalid secret key/i,
    );
    expect(store.setItemAsync).toHaveBeenCalledTimes(2);
  });

  it("rolls back the secret if saving the public key fails", async () => {
    store.setItemAsync.mockImplementation(async (key) => {
      if (key === walletPublicKey) throw new Error("storage failure");
    });
    await expect(generateWallet()).rejects.toThrow("storage failure");
    expect(store.deleteItemAsync).toHaveBeenCalledWith(walletSecretKey);
  });

  it("returns the public key and wipes both wallet values", async () => {
    store.getItemAsync.mockResolvedValue("Gpublic");
    await expect(getPublicKey()).resolves.toBe("Gpublic");
    await wipe();
    expect(store.deleteItemAsync).toHaveBeenCalledWith(walletSecretKey);
    expect(store.deleteItemAsync).toHaveBeenCalledWith(walletPublicKey);
    expect(mockAppendAuditLogEntry).toHaveBeenCalledWith(
      "wallet_wipe",
      "success",
    );
  });

  it("records a failed wipe and rethrows", async () => {
    store.deleteItemAsync.mockRejectedValueOnce(
      new Error("keychain unavailable"),
    );

    await expect(wipe()).rejects.toThrow("keychain unavailable");

    expect(mockAppendAuditLogEntry).toHaveBeenCalledWith(
      "wallet_wipe",
      "failure",
      {
        errorMessage: "keychain unavailable",
      },
    );
  });

  it("signs XDR with the stored key without exposing the secret", async () => {
    const keypair = Keypair.random();
    store.getItemAsync.mockImplementation(async (key) =>
      key === walletSecretKey ? keypair.secret() : null,
    );
    const transaction = new TransactionBuilder(
      new Account(keypair.publicKey(), "1"),
      { fee: "100", networkPassphrase: Networks.TESTNET },
    )
      .addOperation(
        Operation.payment({
          destination: Keypair.random().publicKey(),
          asset: Asset.native(),
          amount: "1",
        }),
      )
      .setTimeout(30)
      .build();

    const signed = await sign(transaction.toXDR(), Networks.TESTNET);
    expect(signed).not.toBe(transaction.toXDR());
    expect(signed).not.toContain(keypair.secret());
    expect(mockAppendAuditLogEntry).toHaveBeenCalledWith("signing", "success");
    const audit = JSON.stringify(mockAppendAuditLogEntry.mock.calls);
    expect(audit).not.toContain(keypair.secret());
    expect(audit).not.toContain(signed);
  });

  it("requires biometric confirmation before signing with the stored wallet", async () => {
    const keypair = Keypair.random();
    store.getItemAsync.mockImplementation(async (key) =>
      key === walletSecretKey ? keypair.secret() : null,
    );
    const transaction = new TransactionBuilder(
      new Account(keypair.publicKey(), "1"),
      { fee: "100", networkPassphrase: Networks.TESTNET },
    )
      .addOperation(
        Operation.payment({
          destination: Keypair.random().publicKey(),
          asset: Asset.native(),
          amount: "1",
        }),
      )
      .setTimeout(30)
      .build();

    const signed = await signWithBiometrics(
      transaction.toXDR(),
      Networks.TESTNET,
    );

    expect(localAuth.authenticateAsync).toHaveBeenCalledTimes(1);
    expect(signed).not.toBe(transaction.toXDR());
    expect(signed).not.toContain(keypair.secret());
    expect(mockAppendAuditLogEntry).toHaveBeenCalledWith("signing", "success");
  });

  it("does not sign when biometric confirmation fails", async () => {
    const keypair = Keypair.random();
    store.getItemAsync.mockImplementation(async (key) =>
      key === walletSecretKey ? keypair.secret() : null,
    );
    localAuth.authenticateAsync.mockResolvedValue({
      success: false,
      error: "user_cancel",
    });
    const transaction = new TransactionBuilder(
      new Account(keypair.publicKey(), "1"),
      { fee: "100", networkPassphrase: Networks.TESTNET },
    )
      .addOperation(Operation.bumpSequence({ bumpTo: "2" }))
      .setTimeout(30)
      .build();

    await expect(
      signWithBiometrics(transaction.toXDR(), Networks.TESTNET),
    ).rejects.toThrow("Biometric authentication was not completed.");
    expect(store.getItemAsync).not.toHaveBeenCalledWith(walletSecretKey);
    expect(mockAppendAuditLogEntry).toHaveBeenCalledWith("signing", "failure", {
      errorMessage: "Biometric authentication was not completed.",
    });
  });

  it("rejects invalid XDR with a safe message and records the failure", async () => {
    const secret = Keypair.random().secret();
    store.getItemAsync.mockImplementation(async (key) =>
      key === walletSecretKey ? secret : null,
    );

    await expect(sign("not-xdr", Networks.TESTNET)).rejects.toThrow(
      "Unable to sign this Stellar transaction.",
    );

    expect(mockAppendAuditLogEntry).toHaveBeenCalledWith("signing", "failure", {
      errorMessage: "Unable to sign this Stellar transaction.",
    });
    const audit = JSON.stringify(mockAppendAuditLogEntry.mock.calls);
    expect(audit).not.toContain(secret);
    expect(audit).not.toContain("not-xdr");
  });

  it("reports corrupt stored secret safely without exposing it", async () => {
    store.getItemAsync.mockImplementation(async (key) =>
      key === walletSecretKey ? "CORRUPT_SECRET_VALUE" : null,
    );
    const transaction = new TransactionBuilder(
      new Account(
        "GBAIT6C47YTJOMN5LM7K2KTK7SK4Y3TAWQX34LZGXOQK74XM3BQHH74I",
        "1",
      ),
      { fee: "100", networkPassphrase: Networks.TESTNET },
    )
      .addOperation(
        Operation.payment({
          destination: Keypair.random().publicKey(),
          asset: Asset.native(),
          amount: "1",
        }),
      )
      .setTimeout(30)
      .build();

    await expect(sign(transaction.toXDR(), Networks.TESTNET)).rejects.toThrow();

    const audit = JSON.stringify(mockAppendAuditLogEntry.mock.calls);
    expect(audit).not.toContain("CORRUPT_SECRET_VALUE");
  });

  it("throws clear error when importing invalid secret", async () => {
    await expect(importWallet("INVALID_SECRET_TOO_SHORT")).rejects.toThrow(
      /invalid secret key/i,
    );
  });

  it("continues wipe even when one storage delete fails", async () => {
    store.deleteItemAsync.mockImplementation(async (key) => {
      if (key === walletSecretKey) throw new Error("first delete failed");
      return;
    });

    await wipe();

    expect(store.deleteItemAsync).toHaveBeenCalledWith(walletSecretKey);
    expect(store.deleteItemAsync).toHaveBeenCalledWith(walletPublicKey);
    expect(mockAppendAuditLogEntry).toHaveBeenCalledWith(
      "wallet_wipe",
      "success",
    );
  });

  it("does not expose secrets in error messages", async () => {
    const secret = Keypair.random().secret();
    store.getItemAsync.mockImplementation(async (key) =>
      key === walletSecretKey ? secret : null,
    );

    await expect(sign("", Networks.TESTNET)).rejects.toThrow();

    const allCalls = JSON.stringify(mockAppendAuditLogEntry.mock.calls);
    expect(allCalls).not.toContain(secret);
  });
});
