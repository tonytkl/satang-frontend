import { afterEach, describe, expect, it, jest } from "@jest/globals";
import {
  BackgroundSyncController,
  type BackgroundSyncTarget,
} from "@/features/sync/background";
import type { SyncSummary } from "@/features/sync/coordinator";
import type { RecordChange } from "@/features/sync/events";
import type { SyncScope } from "@/features/sync/types";

const target: BackgroundSyncTarget = {
  scope: { environment: "local", accountId: "local-user" },
  baseUrl: "http://127.0.0.1:3000",
  token: "",
};

const summary: SyncSummary = {
  pages: 1,
  accepted: 0,
  conflicts: 0,
  rejected: 0,
};

function createController(
  sync: (target: BackgroundSyncTarget) => Promise<SyncSummary>,
  throttleMs = 10_000,
) {
  let listener: ((change: RecordChange) => void) | undefined;
  const coordinator = {
    sync: jest.fn(
      (scope: SyncScope, baseUrl: string, token: string) =>
        sync({ scope, baseUrl, token }),
    ),
  };
  const controller = new BackgroundSyncController({
    coordinator,
    target,
    throttleMs,
    subscribe: (nextListener) => {
      listener = nextListener;
      return () => {
        listener = undefined;
      };
    },
  });
  return {
    controller,
    coordinator,
    notify: (scope = target.scope) => {
      listener?.({ scope, entityType: "wallet", id: "wallet-1" });
    },
  };
}

describe("BackgroundSyncController", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("syncs immediately once when the app starts", async () => {
    const { controller, coordinator } = createController(async () => summary);

    controller.start();
    await Promise.resolve();

    expect(coordinator.sync).toHaveBeenCalledTimes(1);
    expect(coordinator.sync).toHaveBeenCalledWith(
      target.scope,
      target.baseUrl,
      target.token,
    );
    controller.stop();
  });

  it("coalesces continuous local changes into the configured interval", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-01T00:00:00.000Z"));
    const { controller, coordinator, notify } = createController(
      async () => summary,
      5_000,
    );
    controller.start();
    await Promise.resolve();

    notify();
    await jest.advanceTimersByTimeAsync(4_000);
    notify();
    notify();
    expect(coordinator.sync).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(1_000);
    expect(coordinator.sync).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(5_000);
    expect(coordinator.sync).toHaveBeenCalledTimes(2);
    controller.stop();
  });

  it("queues one follow-up when a record changes during an active sync", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-01T00:00:00.000Z"));
    let finishSync: (() => void) | undefined;
    const { controller, coordinator, notify } = createController(
      () =>
        new Promise<SyncSummary>((resolve) => {
          finishSync = () => resolve(summary);
        }),
      5_000,
    );
    controller.start();
    notify();
    notify();
    expect(coordinator.sync).toHaveBeenCalledTimes(1);

    finishSync?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(coordinator.sync).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(5_000);
    expect(coordinator.sync).toHaveBeenCalledTimes(2);
    controller.stop();
  });

  it("retries a failed sync with throttled backoff", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-01T00:00:00.000Z"));
    const sync = jest
      .fn<(target: BackgroundSyncTarget) => Promise<SyncSummary>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(summary);
    const { controller, coordinator } = createController(sync, 5_000);

    controller.start();
    await Promise.resolve();
    await Promise.resolve();
    expect(coordinator.sync).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(4_999);
    expect(coordinator.sync).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(coordinator.sync).toHaveBeenCalledTimes(2);

    await jest.advanceTimersByTimeAsync(60_000);
    expect(coordinator.sync).toHaveBeenCalledTimes(2);
    controller.stop();
  });

  it("does not continue retrying after it is stopped", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-01T00:00:00.000Z"));
    const { controller, coordinator } = createController(
      async () => {
        throw new Error("offline");
      },
      5_000,
    );

    controller.start();
    await Promise.resolve();
    await Promise.resolve();
    controller.stop();
    await jest.advanceTimersByTimeAsync(10_000);

    expect(coordinator.sync).toHaveBeenCalledTimes(1);
  });

  it("ignores changes belonging to another account or environment", async () => {
    const { controller, coordinator, notify } = createController(
      async () => summary,
    );
    controller.start();
    await Promise.resolve();

    notify({ environment: "prod", accountId: "another-user" });
    await Promise.resolve();

    expect(coordinator.sync).toHaveBeenCalledTimes(1);
    controller.stop();
  });
});
