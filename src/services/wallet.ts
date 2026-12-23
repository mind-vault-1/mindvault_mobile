import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

import { appendAuditLogEntry } from "./auditLog";
import { isBiometricAvailable, isBiometricLockEnabled } from "./secureStorage";
import { validateStellarSecret } from "../utils/validateStellarSecret";

const SECRET_KEY = "mindvault_wallet_secret";
const PUBLIC_KEY = "mindvault_wallet_public";

function safeErrorMessage(
  error: unknown,
  fallback: string,
  secret?: string,
): string {
  const message =
    error instanceof Error && error.message ? error.message : fallback;
  return secret ? message.split(secret).join("[redacted]") : message;
}

/** Creates a wallet, storing its secret only in the device's SecureStore. */
export async function generateWallet(): Promise<string> {
  const keypair = Keypair.random();
  await persistKeypair(keypair);
  return keypair.publicKey();
}

/** Imports a Stellar secret after validating its StrKey checksum and format. */
export async function importWallet(secret: string): Promise<string> {
  if (!secret || typeof secret !== "string") {
    throw new Error("Invalid Stellar secret key.");
  }
  const validation = validateStellarSecret(secret);
  if (!validation.isValid) {
    throw new Error(validation.errorMessage ?? "Invalid Stellar secret key.");
  }

  let keypair: Keypair;
  try {
    keypair = Keypair.fromSecret(secret.trim());
  } catch {
    throw new Error("Invalid Stellar secret key.");
  }
  await persistKeypair(keypair);
  return keypair.publicKey();
}

async function persistKeypair(keypair: Keypair): Promise<void> {
  // Write the secret first; if either write fails, don't leave a half-configured wallet.
  await SecureStore.setItemAsync(SECRET_KEY, keypair.secret());
  try {
    await SecureStore.setItemAsync(PUBLIC_KEY, keypair.publicKey());
  } catch (error) {
    await SecureStore.deleteItemAsync(SECRET_KEY).catch(() => undefined);
    throw error;
  }
}

/** Returns the public address, or null when no wallet has been configured. */
export async function getPublicKey(): Promise<string | null> {
  return SecureStore.getItemAsync(PUBLIC_KEY);
}

async function unlockSecret(): Promise<string> {
  if (await isBiometricLockEnabled()) {
    // Do not silently bypass an enabled lock if biometrics are unavailable.
    if (!(await isBiometricAvailable())) {
      throw new Error(
        "Biometric authentication is unavailable for this wallet.",
      );
    }
    let result: LocalAuthentication.LocalAuthenticationResult;
    try {
      result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock your Stellar wallet",
      });
    } catch {
      throw new Error("Biometric authentication failed.");
    }
    if (!result.success) {
      throw new Error("Biometric authentication was not completed.");
    }
  }

  return readSecret();
}

async function readSecret(): Promise<string> {
  const secret = await SecureStore.getItemAsync(SECRET_KEY);
  if (!secret) throw new Error("No wallet has been configured.");
  if (!secret.startsWith("S")) {
    throw new Error("The stored wallet key is invalid.");
  }
  return secret;
}

function signWithSecret(
  xdr: string,
  passphrase: string,
  secret: string,
): string {
  const validation = validateStellarSecret(secret);
  if (!validation.isValid) throw new Error("The stored wallet key is invalid.");

  try {
    const transaction = TransactionBuilder.fromXDR(xdr, passphrase);
    transaction.sign(Keypair.fromSecret(secret));
    return transaction.toXDR();
  } catch {
    throw new Error("Unable to sign this Stellar transaction.");
  }
}

/**
 * Signs a transaction XDR with the locally stored key. The secret is never
 * returned from this module or sent over the network.
 */
export async function sign(xdr: string, passphrase: string): Promise<string> {
  let secret: string | undefined;
  try {
    if (!xdr.trim() || !passphrase.trim()) {
      throw new Error("Transaction XDR and network passphrase are required.");
    }

    secret = await unlockSecret();
    const signed = signWithSecret(xdr, passphrase, secret);
    await appendAuditLogEntry("signing", "success");
    return signed;
  } catch (error) {
    await appendAuditLogEntry("signing", "failure", {
      errorMessage: safeErrorMessage(
        error,
        "Unable to sign this Stellar transaction.",
        secret,
      ),
    });
    throw error;
  }
}

/** Signs with the stored wallet after an explicit biometric confirmation. */
export async function signWithBiometrics(
  xdr: string,
  passphrase: string,
): Promise<string> {
  let secret: string | undefined;
  try {
    if (!xdr.trim() || !passphrase.trim()) {
      throw new Error("Transaction XDR and network passphrase are required.");
    }
    if (!(await isBiometricAvailable())) {
      throw new Error(
        "Biometric authentication is unavailable for this wallet.",
      );
    }

    let result: LocalAuthentication.LocalAuthenticationResult;
    try {
      result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Confirm signing with your Stellar wallet",
      });
    } catch {
      throw new Error("Biometric authentication failed.");
    }
    if (!result.success) {
      throw new Error("Biometric authentication was not completed.");
    }

    secret = await readSecret();
    const signed = signWithSecret(xdr, passphrase, secret);
    await appendAuditLogEntry("signing", "success");
    return signed;
  } catch (error) {
    await appendAuditLogEntry("signing", "failure", {
      errorMessage: safeErrorMessage(
        error,
        "Unable to sign this Stellar transaction.",
        secret,
      ),
    });
    throw error;
  }
}

/** Permanently removes the local wallet keypair. */
export async function wipe(): Promise<void> {
  const errors: Error[] = [];
  try {
    try {
      await SecureStore.deleteItemAsync(SECRET_KEY);
    } catch (error) {
      errors.push(error instanceof Error ? error : new Error(String(error)));
    }
    try {
      await SecureStore.deleteItemAsync(PUBLIC_KEY);
    } catch (error) {
      errors.push(error instanceof Error ? error : new Error(String(error)));
    }

    // Only throw if both failed
    if (errors.length === 2) {
      throw new Error("Failed to wipe the local wallet.");
    }

    if (errors.length > 0) {
      throw errors[0];
    }
    await appendAuditLogEntry("wallet_wipe", "success");
  } catch (error) {
    await appendAuditLogEntry("wallet_wipe", "failure", {
      errorMessage: safeErrorMessage(error, "Unable to wipe the local wallet."),
    });
    throw error;
  }
}
