import React from "react";
import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, waitFor, within } from "@testing-library/react-native";
import { SyncHomeScreen } from "@/features/sync/SyncHomeScreen";
import { postSync } from "@/features/sync/api";
import type { FetchRequest } from "@/features/sync/api";
import { SyncCoordinator } from "@/features/sync/coordinator";
import type { SyncCoordinatorPort } from "@/features/sync/coordinator";
import type { SyncRepositoryPort } from "@/features/sync/repository";

import "@/shared/i18n";

jest.mock("expo-crypto", () => ({
  randomUUID: () => "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
}));

// TODO: Remove these tests when the prototype sync screen is retired.
describe("SyncHomeScreen", () => {
  const originalBaseUrl = process.env.EXPO_PUBLIC_BASE_API_URL;
  const originalEnvironment = process.env.EXPO_PUBLIC_ENVIRONMENT;

  afterEach(() => {
    if (originalBaseUrl === undefined) {
      delete process.env.EXPO_PUBLIC_BASE_API_URL;
    } else {
      process.env.EXPO_PUBLIC_BASE_API_URL = originalBaseUrl;
    }
    if (originalEnvironment === undefined) {
      delete process.env.EXPO_PUBLIC_ENVIRONMENT;
    } else {
      process.env.EXPO_PUBLIC_ENVIRONMENT = originalEnvironment;
    }
  });

  it("uses the configured local environment and adds sample records", async () => {
    process.env.EXPO_PUBLIC_BASE_API_URL = "http://192.0.2.1:3000";
    process.env.EXPO_PUBLIC_ENVIRONMENT = "local";
    const saveRecord = jest.fn<SyncRepositoryPort["saveRecord"]>(
      async () => undefined,
    );
    const repository: SyncRepositoryPort = {
      listRecords: async () => [],
      getRejectedOperations: async () => [],
      getRecord: async () => null,
      saveRecord,
      deleteRecord: async () => undefined,
      getOutboxBatch: async () => [],
      getOutboxCount: async () => 0,
      getSyncState: async () => ({}),
      applySyncPage: async () => undefined,
    };
    const coordinator = {
      sync: async () => ({
        pages: 1,
        accepted: 0,
        conflicts: 0,
        rejected: 0,
      }),
    } satisfies SyncCoordinatorPort;
    const view = await render(
      <SyncHomeScreen repository={repository} coordinator={coordinator} />,
    );

    expect(view.getByText("Environment: local")).toBeTruthy();
    expect(view.getByLabelText("API base URL")).toHaveProp(
      "value",
      "http://192.0.2.1:3000",
    );
    const addSampleButton = await view.findByText("Add sample data");
    await waitFor(() => expect(addSampleButton).toBeEnabled());
    expect(view.getByLabelText("API base URL")).toHaveProp(
      "value",
      "http://192.0.2.1:3000",
    );
    await fireEvent.press(addSampleButton);

    await waitFor(() => expect(saveRecord).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(addSampleButton).toBeEnabled());
    expect(saveRecord.mock.calls.map((call) => call[1])).toEqual([
      "wallet",
      "category",
      "transaction",
    ]);
  });

  it("shows a configuration error when the API URL is missing", async () => {
    delete process.env.EXPO_PUBLIC_BASE_API_URL;
    process.env.EXPO_PUBLIC_ENVIRONMENT = "local";
    const view = await render(<SyncHomeScreen />);

    expect(await view.findByText("Enter a valid API base URL.")).toBeTruthy();
    expect(view.queryByText("Sync now")).toBeNull();
  });

  it("keeps record actions available inside the scrollable content", async () => {
    process.env.EXPO_PUBLIC_BASE_API_URL = "http://192.0.2.1:3000";
    process.env.EXPO_PUBLIC_ENVIRONMENT = "local";
    const deleteRecord = jest.fn<SyncRepositoryPort["deleteRecord"]>(
      async () => undefined,
    );
    const repository: SyncRepositoryPort = {
      listRecords: async () => [{
        entityType: "wallet",
        record: {
          id: "wallet-1",
          name: "Cash",
          currency: "THB",
          type: "DEBIT",
          isActive: true,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
        updatedAt: "2026-12-01T00:00:00.000Z",
        deleted: false,
      }],
      getRejectedOperations: async () => [],
      getRecord: async () => null,
      saveRecord: async () => undefined,
      deleteRecord,
      getOutboxBatch: async () => [],
      getOutboxCount: async () => 0,
      getSyncState: async () => ({}),
      applySyncPage: async () => undefined,
    };
    const view = await render(<SyncHomeScreen repository={repository} />);
    const content = view.getByTestId("sync-content");
    const deleteButton = await within(content).findByRole("button", { name: "Delete" });

    expect(within(content).getByText("Cash")).toBeTruthy();
    expect(content).toHaveProp("keyboardShouldPersistTaps", "handled");
    await fireEvent.press(deleteButton);
    await waitFor(() => expect(deleteRecord).toHaveBeenCalledWith(
      { environment: "local-sam:http://192.0.2.1:3000", accountId: "local-user" },
      "wallet",
      "wallet-1",
    ));
  });

  it("re-enables local actions when a sync response body times out", async () => {
    process.env.EXPO_PUBLIC_BASE_API_URL = "http://192.0.2.1:3000";
    process.env.EXPO_PUBLIC_ENVIRONMENT = "local";
    const repository: SyncRepositoryPort = {
      listRecords: async () => [{
        entityType: "wallet",
        record: {
          id: "wallet-1", name: "Cash", currency: "THB", type: "DEBIT",
          isActive: true, createdAt: "2026-12-01T00:00:00.000Z",
        },
        updatedAt: "2026-12-01T00:00:00.000Z", deleted: false,
      }],
      getRejectedOperations: async () => [],
      getRecord: async () => null,
      saveRecord: async () => undefined,
      deleteRecord: async () => undefined,
      getOutboxBatch: async () => [],
      getOutboxCount: async () => 0,
      getSyncState: async () => ({}),
      applySyncPage: async () => undefined,
    };
    const fetchRequest = jest.fn<FetchRequest>().mockResolvedValue({
      ok: true, status: 200, text: () => new Promise<string>(() => undefined),
    } as Response);
    const coordinator = new SyncCoordinator(
      repository,
      (baseUrl, token, request) => postSync(baseUrl, token, request, fetchRequest),
    );
    const view = await render(<SyncHomeScreen repository={repository} coordinator={coordinator} />);
    const sampleButton = await view.findByRole("button", { name: "Add sample data" });
    await waitFor(() => expect(sampleButton).toBeEnabled());
    const syncButton = view.getByRole("button", { name: "Sync now" });
    const refreshButton = view.getByRole("button", { name: "Refresh local records" });
    const editButton = view.getByRole("button", { name: "Edit" });
    const deleteButton = view.getByRole("button", { name: "Delete" });

    jest.useFakeTimers();
    try {
      await fireEvent.press(syncButton);
      await act(async () => { await jest.advanceTimersByTimeAsync(0); });
      expect(fetchRequest).toHaveBeenCalledTimes(1);
      for (const button of [sampleButton, refreshButton, editButton, deleteButton]) {
        expect(button).toBeDisabled();
      }

      await act(async () => { await jest.advanceTimersByTimeAsync(30_000); });
      expect(view.getByText("The sync request timed out.")).toBeTruthy();
      for (const button of [sampleButton, refreshButton, editButton, deleteButton]) {
        expect(button).toBeEnabled();
      }
    } finally {
      jest.useRealTimers();
    }
  });

  it("rejects a missing environment instead of defaulting to local", async () => {
    process.env.EXPO_PUBLIC_BASE_API_URL = "http://192.0.2.1:3000";
    delete process.env.EXPO_PUBLIC_ENVIRONMENT;
    const view = await render(<SyncHomeScreen />);

    expect(
      view.getByText("Set EXPO_PUBLIC_ENVIRONMENT to local, staging, or prod."),
    ).toBeTruthy();
    expect(view.queryByText("Sync now")).toBeNull();
  });

  it("uses the production scope and token when syncing", async () => {
    process.env.EXPO_PUBLIC_BASE_API_URL = "https://api.example.test";
    process.env.EXPO_PUBLIC_ENVIRONMENT = "prod";
    const token = `header.${globalThis.btoa(JSON.stringify({ sub: "account-123" }))}.signature`;
    const sync = jest.fn<SyncCoordinatorPort["sync"]>().mockResolvedValue({
      pages: 1,
      accepted: 0,
      conflicts: 0,
      rejected: 0,
    });
    const repository: SyncRepositoryPort = {
      listRecords: async () => [],
      getRejectedOperations: async () => [],
      getRecord: async () => null,
      saveRecord: async () => undefined,
      deleteRecord: async () => undefined,
      getOutboxBatch: async () => [],
      getOutboxCount: async () => 0,
      getSyncState: async () => ({}),
      applySyncPage: async () => undefined,
    };
    const view = await render(
      <SyncHomeScreen repository={repository} coordinator={{ sync }} />,
    );

    expect(view.getByText("Environment: prod")).toBeTruthy();
    expect(view.getByText("Production: changes will affect real data.")).toBeTruthy();
    expect(view.queryByText("Sync now")).toBeNull();
    await fireEvent.changeText(
      view.getByLabelText("Cognito ID token (kept in memory)"),
      token,
    );
    const syncButton = await view.findByText("Sync now");
    await waitFor(() => expect(syncButton).toBeEnabled());
    await fireEvent.press(syncButton);

    await waitFor(() =>
      expect(sync).toHaveBeenCalledWith(
        { environment: "prod:https://api.example.test", accountId: "account-123" },
        "https://api.example.test",
        token,
      ),
    );
  });

  it("shows an error when loading local records fails", async () => {
    process.env.EXPO_PUBLIC_BASE_API_URL = "http://192.0.2.1:3000";
    process.env.EXPO_PUBLIC_ENVIRONMENT = "local";
    const repository: SyncRepositoryPort = {
      listRecords: async () => {
        throw new Error("Cannot read local records");
      },
      getRejectedOperations: async () => [],
      getRecord: async () => null,
      saveRecord: async () => undefined,
      deleteRecord: async () => undefined,
      getOutboxBatch: async () => [],
      getOutboxCount: async () => 0,
      getSyncState: async () => ({}),
      applySyncPage: async () => undefined,
    };
    const view = await render(<SyncHomeScreen repository={repository} />);

    expect(await view.findByText("Cannot read local records")).toBeTruthy();
  });
});
