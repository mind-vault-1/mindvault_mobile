import {
  FEATURE_FLAGS,
  areDeveloperFlagsVisible,
  getBuildFeatureFlagOverrides,
  listFeatureFlags,
} from "./flags";

const mockExtra: Record<string, unknown> = {};
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: mockExtra };
    },
  },
}));

const ENV_KEY = "EXPO_PUBLIC_FEATURE_FLAGS";
let savedEnv: string | undefined;

beforeEach(() => {
  for (const key of Object.keys(mockExtra)) delete mockExtra[key];
  savedEnv = process.env[ENV_KEY];
  delete process.env[ENV_KEY];
});

afterEach(() => {
  if (savedEnv === undefined) delete process.env[ENV_KEY];
  else process.env[ENV_KEY] = savedEnv;
});

describe("getBuildFeatureFlagOverrides", () => {
  it("parses valid JSON and drops unknown or non-boolean flags", () => {
    mockExtra.featureFlags = JSON.stringify({
      newScanner: true,
      wallet: false,
      beta: "yes",
      unknownFlag: true,
    });

    expect(getBuildFeatureFlagOverrides()).toEqual({ newScanner: true, wallet: false });
  });

  it("accepts an object from expo config", () => {
    mockExtra.featureFlags = { beta: true };

    expect(getBuildFeatureFlagOverrides()).toEqual({ beta: true });
  });

  it("returns an empty object for invalid JSON and non-object values", () => {
    for (const value of ["not json", "true", "[]", "null", 42, null]) {
      mockExtra.featureFlags = value;
      expect(getBuildFeatureFlagOverrides()).toEqual({});
    }
  });

  it("falls back to the environment variable when config has no flags", () => {
    process.env[ENV_KEY] = '{"beta":true}';

    expect(getBuildFeatureFlagOverrides()).toEqual({ beta: true });
  });
});

describe("listFeatureFlags", () => {
  it("marks only true values as enabled", () => {
    expect(listFeatureFlags({ newScanner: true, wallet: false, beta: true })).toEqual([
      { name: "newScanner", enabled: true },
      { name: "wallet", enabled: false },
      { name: "beta", enabled: true },
    ]);
    expect(listFeatureFlags({ newScanner: true, wallet: false, beta: true })).toHaveLength(
      FEATURE_FLAGS.length,
    );
  });

  it("uses build overrides by default", () => {
    mockExtra.featureFlags = JSON.stringify({ wallet: true });

    expect(listFeatureFlags()).toEqual([
      { name: "newScanner", enabled: false },
      { name: "wallet", enabled: true },
      { name: "beta", enabled: false },
    ]);
  });

  it("shows developer flags only in development", () => {
    expect(areDeveloperFlagsVisible(true)).toBe(true);
    expect(areDeveloperFlagsVisible(false)).toBe(false);
  });
});
