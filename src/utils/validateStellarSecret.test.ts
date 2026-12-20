import { Buffer } from "buffer";
import { StrKey } from "@stellar/stellar-sdk";

import { validateStellarSecret } from "./validateStellarSecret";

// jest.setup.js stubs the SDK; the validator needs the real StrKey.
jest.mock("@stellar/stellar-sdk", () => jest.requireActual("@stellar/stellar-sdk"));

// Built from fixed bytes, so no real account key appears in the repository.
const VALID = StrKey.encodeEd25519SecretSeed(Buffer.alloc(32, 1));
const BAD_CHECKSUM = VALID.slice(0, -1) + (VALID.endsWith("A") ? "B" : "A");

const REQUIRED = "Secret key is required.";
const WRONG_PREFIX = "Invalid secret key format. Stellar secret keys start with 'S'.";
const INVALID = "Invalid secret key. Check the key and try again.";

describe("validateStellarSecret", () => {
  it.each(["", "   ", "\n\t"])("requires a value for %j", (input) => {
    expect(validateStellarSecret(input)).toEqual({ isValid: false, errorMessage: REQUIRED });
  });

  it("rejects a key that does not start with S", () => {
    const publicKey = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 1));

    expect(validateStellarSecret(publicKey)).toEqual({
      isValid: false,
      errorMessage: WRONG_PREFIX,
    });
  });

  it.each([BAD_CHECKSUM, VALID.slice(0, -1), "SNOTAKEY"])("rejects %s", (input) => {
    expect(validateStellarSecret(input)).toEqual({ isValid: false, errorMessage: INVALID });
  });

  it("accepts a valid key, with or without surrounding whitespace", () => {
    const valid = { isValid: true, errorMessage: null };

    expect(validateStellarSecret(VALID)).toEqual(valid);
    expect(validateStellarSecret(`  ${VALID}\n`)).toEqual(valid);
  });

  it("never echoes the input in the error message", () => {
    expect(validateStellarSecret(BAD_CHECKSUM).errorMessage).not.toContain(BAD_CHECKSUM);
  });
});
