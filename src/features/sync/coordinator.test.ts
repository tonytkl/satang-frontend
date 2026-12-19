import { describe, expect, it, jest } from "@jest/globals";
import { SyncCoordinator } from "@/features/sync/coordinator";
import type { SyncRequestDTO, SyncResponseDTO } from "@/features/sync/dto";
import type { SyncRepositoryPort } from "@/features/sync/repository";
import type {
  SyncOperation,
} from "@/features/sync/types";

const scope = { environment: "local-sam", accountId: "local-user" };
const operation: SyncOperation = {
  operationId: "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
  entityType: "wallet",
  action: "upsert",
  id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
  updatedAt: "2026-12-01T01:00:00.000Z",
  record: {
    id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
    name: "Cash",
    currency: "THB",
    type: "DEBIT",
    isActive: true,
    createdAt: "2026-12-01T00:00:00.000Z",
  },
};

const firstPage: SyncResponseDTO = {
  version: 1,
  cursor: "cursor-0",
  continuation: "continuation-1",
  results: [
    {
      operationId: operation.operationId,
      entityType: operation.entityType,
      id: operation.id,
      status: "accepted",
      updatedAt: operation.updatedAt,
      revision: 1,
      deleted: false,
      record: operation.record,
    },
  ],
  changes: [],
};

function createRepository(): SyncRepositoryPort & {
  applied: SyncRequestDTO[];
  state: { cursor?: string; continuation?: string };
} {
  const repository = {
    applied: [] as SyncRequestDTO[],
    state: {} as { cursor?: string; continuation?: string },
    listRecords: async () => [],
    getRecord: async () => null,
    saveRecord: async () => undefined,
    deleteRecord: async () => undefined,
    getOutboxBatch: async () => [operation],
    getOutboxCount: async () => 1,
    getSyncState: async function () {
      return this.state;
    },
    getRejectedOperations: async () => [],
    applySyncPage: async function (
      _scope: typeof scope,
      request: SyncRequestDTO,
      response: SyncResponseDTO,
    ) {
      this.applied.push(request);
      this.state = {
        cursor: response.cursor,
        continuation: response.continuation,
      };
    },
  };
  return repository;
}

describe("SyncCoordinator", () => {
  it("pushes once, then follows continuation pages with no duplicate operations", async () => {
    const repository = createRepository();
    const requestSync = jest
      .fn<(baseUrl: string, token: string, request: SyncRequestDTO) => Promise<SyncResponseDTO>>()
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce({
        version: 1,
        cursor: "cursor-1",
        results: [],
        changes: [],
      });
    const coordinator = new SyncCoordinator(repository, requestSync);

    const summary = await coordinator.sync(scope, "http://localhost:3000", "");

    expect(summary).toEqual({
      pages: 2,
      accepted: 1,
      conflicts: 0,
      rejected: 0,
    });
    expect(requestSync).toHaveBeenCalledTimes(2);
    expect(requestSync.mock.calls[0][2].operations).toEqual([operation]);
    expect(requestSync.mock.calls[1][2]).toEqual({
      version: 1,
      cursor: "cursor-0",
      continuation: "continuation-1",
      operations: [],
    });
  });

  it("shares one in-flight sync instead of overlapping requests", async () => {
    const repository = createRepository();
    let finishRequest: ((response: SyncResponseDTO) => void) | undefined;
    let signalRequestStarted: (() => void) | undefined;
    const requestStarted = new Promise<void>((resolve) => {
      signalRequestStarted = resolve;
    });
    const requestSync = jest.fn(
      () =>
        new Promise<SyncResponseDTO>((resolve) => {
          finishRequest = resolve;
          signalRequestStarted?.();
        }),
    );
    const coordinator = new SyncCoordinator(repository, requestSync);

    const first = coordinator.sync(scope, "http://localhost:3000", "");
    const second = coordinator.sync(scope, "http://localhost:3000", "");
    expect(first).toBe(second);
    await expect(
      coordinator.sync(
        { ...scope, accountId: "another-user" },
        "http://localhost:3000",
        "",
      ),
    ).rejects.toThrow("another account or environment");

    await requestStarted;
    finishRequest?.({
      version: 1,
      cursor: "cursor-1",
      results: [
        {
          operationId: operation.operationId,
          entityType: operation.entityType,
          id: operation.id,
          status: "accepted",
          updatedAt: operation.updatedAt,
          revision: 1,
          deleted: false,
          record: operation.record,
        },
      ],
      changes: [],
    });

    await first;
    expect(requestSync).toHaveBeenCalledTimes(1);
  });

  it("clears the in-flight sync after failure so another account can retry", async () => {
    const repository = createRepository();
    const requestSync = jest
      .fn<(baseUrl: string, token: string, request: SyncRequestDTO) => Promise<SyncResponseDTO>>()
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValueOnce({
        ...firstPage,
        continuation: undefined,
      });
    const coordinator = new SyncCoordinator(repository, requestSync);

    await expect(
      coordinator.sync(scope, "http://localhost:3000", ""),
    ).rejects.toThrow("network error");

    await expect(
      coordinator.sync(
        { ...scope, accountId: "another-user" },
        "http://localhost:3000",
        "",
      ),
    ).resolves.toMatchObject({ accepted: 1 });
    expect(requestSync).toHaveBeenCalledTimes(2);
  });
});
