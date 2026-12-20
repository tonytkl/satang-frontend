import { useEffect } from "react";
import { Platform } from "react-native";
import { BackgroundSyncController } from "@/features/sync/background";
import {
  getBackgroundSyncTarget,
  getSyncThrottleMs,
} from "@/features/sync/config";
import { syncCoordinator } from "@/features/sync/coordinator";
import { subscribeToRecordChanges } from "@/features/sync/events";

export function BackgroundSync() {
  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }

    let controller: BackgroundSyncController | undefined;
    let lastWarning: string | undefined;
    try {
      controller = new BackgroundSyncController({
        coordinator: syncCoordinator,
        target: getBackgroundSyncTarget(),
        throttleMs: getSyncThrottleMs(),
        subscribe: subscribeToRecordChanges,
        onError: (error) => {
          const message =
            error instanceof Error ? error.message : "The sync server is unavailable.";
          if (message !== lastWarning) {
            console.warn(
              "Background sync unavailable; local data is still saved.",
              message,
            );
            lastWarning = message;
          }
        },
      });
      controller.start();
    } catch (error) {
      console.warn("Background sync could not start.", error);
    }

    return () => {
      controller?.stop();
    };
  }, []);

  return null;
}
