import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";

import { getRemoteConfig, resetRemoteConfigForTests } from "../config/remoteConfig";
import * as remoteConfig from "../config/remoteConfig";
import { useRemoteConfig } from "./useRemoteConfig";

const mockExtra: Record<string, unknown> = {};
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: mockExtra };
    },
  },
}));

const CACHE_KEY = "@mindvault_remote_config";

beforeEach(async () => {
  await AsyncStorage.clear();
  resetRemoteConfigForTests();
  for (const key of Object.keys(mockExtra)) delete mockExtra[key];
});

afterEach(() => jest.restoreAllMocks());

describe("useRemoteConfig", () => {
  it("returns the current config on first render", () => {
    const { result } = renderHook(() => useRemoteConfig());
    expect(result.current).toEqual(getRemoteConfig());
  });

  it("re-renders when the config changes", async () => {
    const { result } = renderHook(() => useRemoteConfig());

    await act(async () => {
      await remoteConfig.loadRemoteConfig();
    });
    expect(result.current).toEqual(getRemoteConfig());

    await AsyncStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ limits: { requestTimeoutMs: 9000, pageSize: 25 } }),
    );
    let notify: (() => void) | undefined;
    const unsubscribe = remoteConfig.subscribeRemoteConfig(() => {
      notify?.();
    });
    unsubscribe();
    await act(async () => {
      await remoteConfig.loadRemoteConfig();
    });
    expect(result.current.limits).toEqual({ requestTimeoutMs: 9000, pageSize: 25 });
    expect(notify).toBeUndefined();
  });

  it("removes its listener on unmount", async () => {
    const unsubscribe = jest.spyOn(remoteConfig, "subscribeRemoteConfig");
    const cleanup = jest.fn();
    unsubscribe.mockReturnValue(cleanup);

    const { unmount } = renderHook(() => useRemoteConfig());
    expect(unsubscribe).toHaveBeenCalledTimes(1);

    unmount();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
