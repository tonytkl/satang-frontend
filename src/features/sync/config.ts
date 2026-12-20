import {
  getBackendMode,
  resolveBackendScope,
} from "@/shared/config/config";
import type { BackgroundSyncTarget } from "@/features/sync/background";

const DEFAULT_SYNC_THROTTLE_SECONDS = 10;

export function getSyncThrottleMs(): number {
  const configured = process.env.EXPO_PUBLIC_SYNC_THROTTLE_SECONDS;
  if (configured === undefined || configured.trim() === "") {
    return DEFAULT_SYNC_THROTTLE_SECONDS * 1000;
  }

  const seconds = Number(configured);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error(
      "EXPO_PUBLIC_SYNC_THROTTLE_SECONDS must be a positive number.",
    );
  }
  return seconds * 1000;
}

export function getBackgroundSyncTarget(): BackgroundSyncTarget {
  const mode = getBackendMode();
  const baseUrl = process.env.EXPO_PUBLIC_BASE_API_URL ?? "";

  if (mode !== "local") {
    throw new Error(
      "Background sync requires an authenticated app session for staging or production.",
    );
  }

  return {
    scope: resolveBackendScope(mode, baseUrl, "local-user"),
    baseUrl,
    token: "",
  };
}
