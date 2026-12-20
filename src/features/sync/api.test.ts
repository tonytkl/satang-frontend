import { afterEach, describe, expect, it, jest } from "@jest/globals";
import {
  assertResponseMatchesRequest,
  MAX_SYNC_RECORD_BYTES,
  postSync,
  SyncApiError,
} from "@/features/sync/api";
import type { FetchRequest } from "@/features/sync/api";
import type { SyncRequestDTO, SyncResponseDTO } from "@/features/sync/dto";

const wallet = {
  id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
  name: "Cash",
  currency: "THB",
  type: "DEBIT" as const,
  isActive: true,
  createdAt: "2026-12-01T00:00:00.000Z",
};

const request: SyncRequestDTO = {
  version: 1,
  operations: [
    {
      operationId: "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
      entityType: "wallet",
      action: "upsert",
      id: wallet.id,
      updatedAt: "2026-12-01T01:00:00.000Z",
      record: wallet,
    },
  ],
};

const responseBody: SyncResponseDTO = {
  version: 1,
  cursor: "opaque-cursor",
  results: [
    {
      operationId: request.operations[0].operationId,
      entityType: "wallet",
      id: wallet.id,
      status: "accepted",
      updatedAt: request.operations[0].updatedAt,
      revision: 1,
      deleted: false,
      record: wallet,
    },
  ],
  changes: [],
};

function mockFetch(body: unknown, status = 200) {
  const response = {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as Response;
  return jest.fn<FetchRequest>().mockResolvedValue(response);
}

describe("sync API", () => {
  it("sends the versioned payload and bearer token to the sync route", async () => {
    const fetchRequest = mockFetch(responseBody);

    const result = await postSync(
      "https://api.example.test/",
      "test-id-token",
      request,
      fetchRequest,
    );

    expect(result.cursor).toBe("opaque-cursor");
    expect(fetchRequest).toHaveBeenCalledWith(
      "https://api.example.test/api/v1.0/sync",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer test-id-token",
        },
        body: JSON.stringify(request),
        signal: expect.anything(),
      }),
    );
  });

  describe("request deadline", () => {
    afterEach(() => {
      jest.useRealTimers();
    });

    it("aborts and times out a fetch that never settles", async () => {
      jest.useFakeTimers();
      const fetchRequest = jest.fn<FetchRequest>(
        () => new Promise<Response>(() => undefined),
      );
      const result = postSync("https://api.example.test", "", request, fetchRequest);
      const failure = expect(result).rejects.toThrow("The sync request timed out.");
      const signal = fetchRequest.mock.calls[0][1]?.signal;
      expect(signal?.aborted).toBe(false);

      await jest.advanceTimersByTimeAsync(29_999);
      expect(signal?.aborted).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      await failure;
      expect(signal?.aborted).toBe(true);
      expect(jest.getTimerCount()).toBe(0);
    });

    it("keeps the original deadline active while the response body stalls", async () => {
      jest.useFakeTimers();
      let resolveFetch: ((response: Response) => void) | undefined;
      const fetchRequest = jest.fn<FetchRequest>(
        () => new Promise<Response>((resolve) => { resolveFetch = resolve; }),
      );
      const text = jest.fn<() => Promise<string>>(
        () => new Promise<string>(() => undefined),
      );
      const result = postSync("https://api.example.test", "", request, fetchRequest);
      const failure = expect(result).rejects.toThrow("The sync request timed out.");
      const signal = fetchRequest.mock.calls[0][1]?.signal;

      await jest.advanceTimersByTimeAsync(20_000);
      const response = await mockFetch(responseBody)("https://api.example.test");
      response.text = text;
      resolveFetch?.(response);
      await jest.advanceTimersByTimeAsync(0);
      expect(text).toHaveBeenCalledTimes(1);
      await jest.advanceTimersByTimeAsync(9_999);
      expect(signal?.aborted).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      await failure;
      expect(signal?.aborted).toBe(true);
      expect(jest.getTimerCount()).toBe(0);
    });

    it("clears the deadline after a completed or failed body read", async () => {
      jest.useFakeTimers();
      const fetchRequest = mockFetch(responseBody);
      await expect(postSync("https://api.example.test", "", request, fetchRequest))
        .resolves.toEqual(responseBody);
      const signal = fetchRequest.mock.calls[0][1]?.signal;
      expect(jest.getTimerCount()).toBe(0);
      await jest.advanceTimersByTimeAsync(30_000);
      expect(signal?.aborted).toBe(false);

      const response = await mockFetch(responseBody)("https://api.example.test");
      response.text = async () => { throw new Error("Body read failed"); };
      const failedBody = jest.fn<FetchRequest>().mockResolvedValue(response);
      await expect(postSync("https://api.example.test", "", request, failedBody))
        .rejects.toThrow("Body read failed");
      expect(jest.getTimerCount()).toBe(0);
    });
  });

  it("surfaces API errors without disguising them as successful responses", async () => {
    await expect(
      postSync(
        "http://127.0.0.1:3000",
        "",
        { version: 1, operations: [] },
        mockFetch({ message: "Invalid cursor" }, 400),
      ),
    ).rejects.toMatchObject({
      name: "SyncApiError",
      message: "Invalid cursor",
      status: 400,
    });
  });

  it("rejects malformed successful responses", async () => {
    await expect(
      postSync(
        "http://127.0.0.1:3000",
        "",
        { version: 1, operations: [] },
        mockFetch({ version: 1, cursor: "cursor", results: [], changes: [{}] }),
      ),
    ).rejects.toBeInstanceOf(SyncApiError);
  });

  it("normalizes omitted false deletion from older servers", async () => {
    const oldServerResponse = {
      ...responseBody,
      results: responseBody.results.map(
        ({ deleted: _deleted, ...result }) => result,
      ),
    };

    await expect(
      postSync(
        "http://127.0.0.1:3000",
        "",
        request,
        mockFetch(oldServerResponse),
      ),
    ).resolves.toMatchObject({
      results: [{ deleted: false }],
    });
  });

  it("rejects invalid local records before sending them", async () => {
    const fetchRequest = mockFetch(responseBody);
    await expect(
      postSync(
        "http://127.0.0.1:3000",
        "",
        {
          ...request,
          operations: [
            {
              ...request.operations[0],
              record: { ...wallet, name: " ".repeat(257) },
            },
          ],
        },
        fetchRequest,
      ),
    ).rejects.toBeInstanceOf(SyncApiError);
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it("enforces the backend's maximum encoded record size", async () => {
    const fetchRequest = mockFetch(responseBody);
    const transaction = {
      id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
      walletId: "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
      walletName: "Cash",
      type: "EXPENSE" as const,
      amount: 42,
      currency: "THB",
      categoryId: "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
      categoryName: "Food",
      description: "x".repeat(MAX_SYNC_RECORD_BYTES),
      date: "2026-12-01",
      createdAt: "2026-12-01T00:00:00.000Z",
    };

    await expect(
      postSync(
        "http://127.0.0.1:3000",
        "",
        {
          version: 1,
          operations: [
            {
              operationId: request.operations[0].operationId,
              entityType: "transaction",
              action: "upsert",
              id: transaction.id,
              updatedAt: request.operations[0].updatedAt,
              record: transaction,
            },
          ],
        },
        fetchRequest,
      ),
    ).rejects.toThrow("invalid record");
    expect(fetchRequest).not.toHaveBeenCalled();
  });

  it("rejects responses that omit an operation result", () => {
    const response = {
      version: 1 as const,
      cursor: "cursor",
      results: [],
      changes: [],
    };
    expect(() => assertResponseMatchesRequest(response, request)).toThrow(
      "omitted operation results",
    );
  });

  it.each([
    { action: "upsert" as const, deleted: true },
    { action: "delete" as const, deleted: false },
  ])(
    "accepts a conflict when $action loses to deleted=$deleted",
    async ({ action, deleted }) => {
      const operation = request.operations[0];
      const conflictRequest: SyncRequestDTO = {
        ...request,
        operations: [
          action === "delete"
            ? { ...operation, action, record: undefined }
            : operation,
        ],
      };
      const conflictResponse: SyncResponseDTO = {
        ...responseBody,
        results: [
          {
            ...responseBody.results[0],
            status: "conflict",
            deleted,
            record: deleted ? undefined : wallet,
          },
        ],
      };

      const result = await postSync(
        "https://api.example.test",
        "",
        conflictRequest,
        mockFetch(conflictResponse),
      );
      expect(() =>
        assertResponseMatchesRequest(result, conflictRequest),
      ).not.toThrow();
    },
  );

  it.each([
    { action: "upsert" as const, deleted: true },
    { action: "delete" as const, deleted: false },
  ])(
    "rejects an accepted $action result with deleted=$deleted",
    ({ action, deleted }) => {
      const operation = request.operations[0];
      const acceptedRequest: SyncRequestDTO = {
        ...request,
        operations: [{ ...operation, action }],
      };
      const acceptedResponse: SyncResponseDTO = {
        ...responseBody,
        results: [{ ...responseBody.results[0], deleted }],
      };

      expect(() =>
        assertResponseMatchesRequest(acceptedResponse, acceptedRequest),
      ).toThrow("invalid outcome");
    },
  );
});
