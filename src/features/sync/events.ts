import type { EntityType, SyncScope } from "@/features/sync/types";

export type RecordChange = {
  scope: SyncScope;
  entityType: EntityType;
  id: string;
};

type RecordChangeListener = (change: RecordChange) => void;

const listeners = new Set<RecordChangeListener>();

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
