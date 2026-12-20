import { describe, expect, it, jest } from "@jest/globals";
import { postSync } from "@/features/sync/api";
import type { FetchRequest } from "@/features/sync/api";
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
  outbox: SyncOperation[];
  rejectedIds: Set<string>;
} {
  const repository = {
    applied: [] as SyncRequestDTO[],
    state: {} as { cursor?: string; continuation?: string },
    outbox: [operation] as SyncOperation[],
    rejectedIds: new Set<string>(),
    listRecords: async () => [],
    getRecord: async () => null,
    saveRecord: async () => undefined,
    deleteRecord: async () => undefined,
    getOutboxBatch: async function (_scope: typeof scope, limit = 10) {
      return this.outbox.filter((item) => !this.rejectedIds.has(item.operationId)).slice(0, limit);
    },
    getOutboxCount: async function () {
      return this.outbox.filter((item) => !this.rejectedIds.has(item.operationId)).length;
    },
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
      for (const result of response.results) {
        if (result.status === "rejected") {
          this.rejectedIds.add(result.operationId);
        } else {
          this.outbox = this.outbox.filter(
            (item) => item.operationId !== result.operationId,
          );
        }
      }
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

  it("drains multiple batches after each pull sequence, excluding rejected operations", async () => {
    const repository = createRepository();
    repository.outbox = Array.from({ length: 21 }, (_, index) => ({
      ...operation,
      operationId: `operation-${index}`,
    }));
    const requestSync = jest.fn(
      async (_baseUrl: string, _token: string, request: SyncRequestDTO): Promise<SyncResponseDTO> => ({
        version: 1,
        cursor: "same-cursor",
        ...(request.operations.length ? { continuation: "next-page" } : {}),
        results: request.operations.map((item) => ({
          operationId: item.operationId,
          entityType: item.entityType,
          id: item.id,
          status: item.operationId === "operation-10"
            ? "rejected"
            : item.operationId === "operation-20" ? "conflict" : "accepted",
          updatedAt: item.updatedAt,
          revision: 1,
          deleted: false,
          record: item.record,
        })),
        changes: [],
      }),
    );
    const coordinator = new SyncCoordinator(repository, requestSync);

    await expect(coordinator.sync(scope, "http://localhost:3000", "")).resolves.toEqual({
      pages: 6, accepted: 19, conflicts: 1, rejected: 1,
    });
    expect(requestSync.mock.calls.map((call) => call[2].operations.length)).toEqual([
      10, 0, 10, 0, 1, 0,
    ]);
    expect(requestSync.mock.calls[2][2]).toMatchObject({
      cursor: "same-cursor", operations: expect.any(Array),
    });
    expect(repository.outbox.map((item) => item.operationId)).toEqual(["operation-10"]);
    expect(await repository.getOutboxCount(scope)).toBe(0);
  });

  it("finishes a saved continuation before uploading waiting operations", async () => {
    const repository = createRepository();
    repository.state = { cursor: "saved-cursor", continuation: "saved-page" };
    const requestSync = jest
      .fn<(baseUrl: string, token: string, request: SyncRequestDTO) => Promise<SyncResponseDTO>>()
      .mockResolvedValueOnce({
        version: 1, cursor: "finished-cursor", results: [], changes: [],
      })
      .mockResolvedValueOnce({
        ...firstPage, cursor: "finished-cursor", continuation: undefined,
      });
    const coordinator = new SyncCoordinator(repository, requestSync);

    await expect(coordinator.sync(scope, "http://localhost:3000", "")).resolves.toEqual({
      pages: 2, accepted: 1, conflicts: 0, rejected: 0,
    });
    expect(requestSync.mock.calls[0][2]).toEqual({
      version: 1, cursor: "saved-cursor", continuation: "saved-page", operations: [],
    });
    expect(requestSync.mock.calls[1][2]).toEqual({
      version: 1, cursor: "finished-cursor", operations: [operation],
    });
  });

  it("rejects a repeated pagination state within a pull sequence", async () => {
    const repository = createRepository();
    repository.outbox = [];
    repository.state = { cursor: "cursor", continuation: "same-page" };
    const requestSync = jest.fn(async (): Promise<SyncResponseDTO> => ({
      version: 1, cursor: "cursor", continuation: "same-page", results: [], changes: [],
    }));
    const coordinator = new SyncCoordinator(repository, requestSync);

    await expect(coordinator.sync(scope, "http://localhost:3000", "")).rejects.toThrow(
      "repeated a pagination state",
    );
    expect(requestSync).toHaveBeenCalledTimes(1);
  });

  it("pulls once even when the outbox is empty", async () => {
    const repository = createRepository();
    repository.outbox = [];
    const requestSync = jest.fn(async (): Promise<SyncResponseDTO> => ({
      version: 1, cursor: "cursor", results: [], changes: [],
    }));
    const coordinator = new SyncCoordinator(repository, requestSync);

    await expect(coordinator.sync(scope, "http://localhost:3000", "")).resolves.toMatchObject({
      pages: 1,
    });
    expect(requestSync).toHaveBeenCalledTimes(1);
    expect(repository.applied[0].operations).toEqual([]);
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

  it("releases a timed-out sync so pending operations can be retried", async () => {
    jest.useFakeTimers();
    try {
      const repository = createRepository();
      const fetchRequest = jest.fn<FetchRequest>()
        .mockResolvedValueOnce({
          ok: true, status: 200, text: () => new Promise<string>(() => undefined),
        } as Response)
        .mockResolvedValueOnce({
          ok: true, status: 200,
          text: async () => JSON.stringify({ ...firstPage, continuation: undefined }),
        } as Response);
      const coordinator = new SyncCoordinator(
        repository,
        (baseUrl, token, request) => postSync(baseUrl, token, request, fetchRequest),
      );

      const first = coordinator.sync(scope, "http://localhost:3000", "");
      const failure = expect(first).rejects.toThrow("The sync request timed out.");
      await jest.advanceTimersByTimeAsync(0);
      expect(fetchRequest).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(30_000);
      await failure;
      expect(repository.outbox).toEqual([operation]);

      await expect(coordinator.sync(scope, "http://localhost:3000", ""))
        .resolves.toMatchObject({ accepted: 1 });
      expect(repository.outbox).toEqual([]);
      expect(fetchRequest).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
