import { afterEach, describe, expect, it } from "@jest/globals";
import { getBackendMode, resolveBackendScope } from "@/shared/config/config";

describe("backend configuration", () => {
  const originalEnvironment = process.env.EXPO_PUBLIC_ENVIRONMENT;

  afterEach(() => {
    if (originalEnvironment === undefined) {
      delete process.env.EXPO_PUBLIC_ENVIRONMENT;
    } else {
      process.env.EXPO_PUBLIC_ENVIRONMENT = originalEnvironment;
    }
  });

  it.each(["local", "staging", "prod"] as const)(
    "reads the %s environment from Expo configuration",
    (mode) => {
      process.env.EXPO_PUBLIC_ENVIRONMENT = mode;
      expect(getBackendMode()).toBe(mode);
    },
  );

  it.each([undefined, "", "production", "invalid"])(
    "rejects a missing or unsupported environment",
    (mode) => {
      if (mode === undefined) {
        delete process.env.EXPO_PUBLIC_ENVIRONMENT;
      } else {
        process.env.EXPO_PUBLIC_ENVIRONMENT = mode;
      }
      expect(() => getBackendMode()).toThrow("EXPO_PUBLIC_ENVIRONMENT");
    },
  );

  it("uses an isolated local SAM identity without persisting credentials", () => {
    expect(
      resolveBackendScope("local", "http://127.0.0.1:3000/", "local-user"),
    ).toEqual({
      environment: "local-sam:http://127.0.0.1:3000",
      accountId: "local-user",
    });
  });

  it("isolates staging and production data by environment, endpoint, and account", () => {
    expect(
      resolveBackendScope(
        "staging",
        "https://api.example.test/",
        "account-123",
      ),
    ).toEqual({
      environment: "staging:https://api.example.test",
      accountId: "account-123",
    });
    expect(
      resolveBackendScope("prod", "https://api.example.test/", "account-123"),
    ).toEqual({
      environment: "prod:https://api.example.test",
      accountId: "account-123",
    });
  });

  it("rejects non-HTTPS deployed environments and missing account IDs", () => {
    expect(() =>
      resolveBackendScope("staging", "http://api.example.test", "account-123"),
    ).toThrow("Staging requires HTTPS");
    expect(() =>
      resolveBackendScope("prod", "http://api.example.test", "account-123"),
    ).toThrow("Production requires HTTPS");
    expect(() =>
      resolveBackendScope("prod", "https://api.example.test", ""),
    ).toThrow("Account ID is required");
  });
});
