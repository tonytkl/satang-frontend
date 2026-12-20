import { afterEach, describe, expect, it } from "@jest/globals";
import {
  getBackgroundSyncTarget,
  getSyncThrottleMs,
} from "@/features/sync/config";

describe("background sync config", () => {
  const originalEnvironment = process.env.EXPO_PUBLIC_ENVIRONMENT;
  const originalBaseUrl = process.env.EXPO_PUBLIC_BASE_API_URL;
  const originalThrottle = process.env.EXPO_PUBLIC_SYNC_THROTTLE_SECONDS;

  afterEach(() => {
    if (originalEnvironment === undefined) {
      delete process.env.EXPO_PUBLIC_ENVIRONMENT;
    } else {
      process.env.EXPO_PUBLIC_ENVIRONMENT = originalEnvironment;
    }
    if (originalBaseUrl === undefined) {
      delete process.env.EXPO_PUBLIC_BASE_API_URL;
    } else {
      process.env.EXPO_PUBLIC_BASE_API_URL = originalBaseUrl;
    }
    if (originalThrottle === undefined) {
      delete process.env.EXPO_PUBLIC_SYNC_THROTTLE_SECONDS;
    } else {
      process.env.EXPO_PUBLIC_SYNC_THROTTLE_SECONDS = originalThrottle;
    }
  });

  it("uses a ten-second throttle by default", () => {
    delete process.env.EXPO_PUBLIC_SYNC_THROTTLE_SECONDS;

    expect(getSyncThrottleMs()).toBe(10_000);
  });

  it("reads the configured throttle in seconds", () => {
    process.env.EXPO_PUBLIC_SYNC_THROTTLE_SECONDS = "2.5";

    expect(getSyncThrottleMs()).toBe(2_500);
  });

  it("rejects a non-positive throttle", () => {
    process.env.EXPO_PUBLIC_SYNC_THROTTLE_SECONDS = "0";

    expect(() => getSyncThrottleMs()).toThrow("positive number");
  });

  it("builds the local app sync target", () => {
    process.env.EXPO_PUBLIC_ENVIRONMENT = "local";
    process.env.EXPO_PUBLIC_BASE_API_URL = "http://127.0.0.1:3000";

    expect(getBackgroundSyncTarget()).toEqual({
      scope: {
        environment: "local-sam:http://127.0.0.1:3000",
        accountId: "local-user",
      },
      baseUrl: "http://127.0.0.1:3000",
      token: "",
    });
  });
});
