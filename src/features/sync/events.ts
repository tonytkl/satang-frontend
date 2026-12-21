import type { EntityType, SyncScope } from "@/features/sync/types";

export type RecordChange = {
  scope: SyncScope;
  entityType: EntityType;
  id: string;
};

export type SyncCommit = {
  scope: SyncScope;
};

type RecordChangeListener = (change: RecordChange) => void;
type SyncCommitListener = (commit: SyncCommit) => void;

const listeners = new Set<RecordChangeListener>();
const syncCommitListeners = new Set<SyncCommitListener>();

export function notifyRecordChanged(change: RecordChange): void {
  for (const listener of listeners) {
    try {
      listener(change);
    } catch (error) {
      console.error("A local record change listener failed.", error);
    }
  }
}

export function subscribeToRecordChanges(
  listener: RecordChangeListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifySyncCommitted(commit: SyncCommit): void {
  for (const listener of syncCommitListeners) {
    try {
      listener(commit);
    } catch (error) {
      console.error("A sync commit listener failed.", error);
    }
  }
}

export function subscribeToSyncCommits(
  listener: SyncCommitListener,
): () => void {
  syncCommitListeners.add(listener);
  return () => {
    syncCommitListeners.delete(listener);
  };
}
