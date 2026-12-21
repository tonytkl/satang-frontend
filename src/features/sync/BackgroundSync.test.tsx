import React from "react";
import { describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { BackgroundSync } from "@/features/sync/BackgroundSync";

let mockOnError: ((error: unknown) => void) | undefined;

jest.mock("@/features/sync/background", () => ({
  BackgroundSyncController: class {
    constructor(options: { onError?: (error: unknown) => void }) {
      mockOnError = options.onError;
    }

    start() {}
    stop() {}
  },
}));

jest.mock("@/features/sync/config", () => ({
  getBackgroundSyncTarget: () => ({
    scope: { environment: "test", accountId: "local-user" },
    baseUrl: "http://localhost",
    token: "",
  }),
  getSyncThrottleMs: () => 1_000,
}));

jest.mock("@/features/sync/coordinator", () => ({
  syncCoordinator: { sync: jest.fn() },
}));

jest.mock("@/features/sync/events", () => ({
  subscribeToRecordChanges: jest.fn(() => jest.fn()),
}));

describe("BackgroundSync", () => {
  it("logs the original sync error without claiming a local save succeeded", async () => {
    const warning = jest.spyOn(console, "warn").mockImplementation(() => {});
    const error = new Error("Local database is unavailable.");
    await render(<BackgroundSync />);

    mockOnError?.(error);

    expect(warning).toHaveBeenCalledWith(
      "Background sync encountered an error.",
      error,
    );
    expect(warning.mock.calls[0][0]).not.toContain("local data is still saved");
    warning.mockRestore();
  });
});
