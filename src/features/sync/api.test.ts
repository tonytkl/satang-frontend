import { describe, expect, it, jest } from "@jest/globals";
import {
  assertResponseMatchesRequest,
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
      }),
    );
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
      description: "x".repeat(16 * 1024),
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
});
