import type { SyncCoordinatorPort } from "@/features/sync/coordinator";
import type { RecordChange } from "@/features/sync/events";
import type { SyncScope } from "@/features/sync/types";

export type BackgroundSyncTarget = {
  scope: SyncScope;
  baseUrl: string;
  token: string;
};

type BackgroundSyncOptions = {
  coordinator: SyncCoordinatorPort;
  target: BackgroundSyncTarget;
  throttleMs: number;
  subscribe: (
    listener: (change: RecordChange) => void,
  ) => () => void;
  onError?: (error: unknown) => void;
};

function scopesMatch(left: SyncScope, right: SyncScope): boolean {
  return (
    left.environment === right.environment &&
    left.accountId === right.accountId
  );
}

export class BackgroundSyncController {
  private activeSync: Promise<void> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private unsubscribe: (() => void) | undefined;
  private lastStartedAt = Number.NEGATIVE_INFINITY;
  private pending = false;

  constructor(private readonly options: BackgroundSyncOptions) {}

  start(): void {
    if (this.unsubscribe) {
      return;
    }

    this.unsubscribe = this.options.subscribe((change) => {
      if (scopesMatch(change.scope, this.options.target.scope)) {
        this.requestSync();
      }
    });
    this.runSync();
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.pending = false;
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }

  private requestSync(): void {
    this.pending = true;
    if (this.activeSync || this.timer !== undefined) {
      return;
    }
    this.schedulePendingSync();
  }

  private schedulePendingSync(): void {
    if (!this.pending || this.activeSync) {
      return;
    }

    const delay = Math.max(
      0,
      this.options.throttleMs - (Date.now() - this.lastStartedAt),
    );
    if (delay > 0) {
      this.timer = setTimeout(() => {
        this.timer = undefined;
        this.runSync();
      }, delay);
      return;
    }
    this.runSync();
  }

  private runSync(): void {
    if (this.activeSync) {
      this.pending = true;
      return;
    }

    this.pending = false;
    this.lastStartedAt = Date.now();
    const active = (async () => {
      const { target } = this.options;
      try {
        await this.options.coordinator.sync(
          target.scope,
          target.baseUrl,
          target.token,
        );
      } catch (error) {
        this.options.onError?.(error);
      } finally {
        this.activeSync = undefined;
        if (this.pending && this.unsubscribe) {
          this.schedulePendingSync();
        }
      }
    })();
    this.activeSync = active;
  }
}
