import {
  assertResponseMatchesRequest,
  postSync,
} from "@/features/sync/api";
import {
  syncRepository,
  type SyncRepositoryPort,
} from "@/features/sync/repository";
import type { SyncRequestDTO } from "@/features/sync/dto";
import { toSyncOperationDTO } from "@/features/sync/mappers";
import type {
  SyncOperation,
  SyncScope,
} from "@/features/sync/types";

export type SyncSummary = {
  pages: number;
  accepted: number;
  conflicts: number;
  rejected: number;
};

export interface SyncCoordinatorPort {
  sync(
    scope: SyncScope,
    baseUrl: string,
    token: string,
  ): Promise<SyncSummary>;
}

type RequestSync = typeof postSync;

export class SyncCoordinator implements SyncCoordinatorPort {
  private activeSync: Promise<SyncSummary> | undefined;
  private activeScopeKey: string | undefined;

  constructor(
    private readonly repository: SyncRepositoryPort,
    private readonly requestSync: RequestSync = postSync,
  ) {}

  sync(
    scope: SyncScope,
    baseUrl: string,
    token: string,
  ): Promise<SyncSummary> {
    if (this.activeSync) {
      const requestedScopeKey = `${scope.environment}\u0000${scope.accountId}`;
      if (this.activeScopeKey !== requestedScopeKey) {
        return Promise.reject(
          new Error("A sync for another account or environment is in progress."),
        );
      }
      return this.activeSync;
    }

    const active = (async () => {
      try {
        return await this.run(scope, baseUrl, token);
      } finally {
        this.activeSync = undefined;
        this.activeScopeKey = undefined;
      }
    })();
    this.activeScopeKey = `${scope.environment}\u0000${scope.accountId}`;
    this.activeSync = active;
    return active;
  }

  private async run(
    scope: SyncScope,
    baseUrl: string,
    token: string,
  ): Promise<SyncSummary> {
    const summary: SyncSummary = {
      pages: 0,
      accepted: 0,
      conflicts: 0,
      rejected: 0,
    };
    const seenStates = new Set<string>();
    let operations: SyncOperation[] | undefined;

    while (true) {
      const state = await this.repository.getSyncState(scope);
      const stateKey = `${state.cursor ?? ""}\u0000${state.continuation ?? ""}`;
      if (seenStates.has(stateKey)) {
        throw new Error("The sync server repeated a pagination state.");
      }
      seenStates.add(stateKey);

      if (operations === undefined) {
        operations = state.continuation
          ? []
          : await this.repository.getOutboxBatch(scope, 10);
      }
      const request: SyncRequestDTO = {
        version: 1,
        ...(state.cursor ? { cursor: state.cursor } : {}),
        ...(state.continuation ? { continuation: state.continuation } : {}),
        operations: operations.map(toSyncOperationDTO),
      };
      const response = await this.requestSync(baseUrl, token, request);
      assertResponseMatchesRequest(response, request);
      await this.repository.applySyncPage(scope, request, response);

      summary.pages += 1;
      for (const result of response.results) {
        if (result.status === "accepted") {
          summary.accepted += 1;
        } else if (result.status === "conflict") {
          summary.conflicts += 1;
        } else {
          summary.rejected += 1;
        }
      }

      if (!response.continuation) {
        operations = await this.repository.getOutboxBatch(scope, 10);
        if (operations.length === 0) {
          return summary;
        }
        seenStates.clear();
      } else {
        operations = [];
      }
    }
  }
}

export const syncCoordinator = new SyncCoordinator(
  syncRepository,
);
