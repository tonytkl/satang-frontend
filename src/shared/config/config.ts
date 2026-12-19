export type BackendMode = "local" | "staging" | "prod";
export type BackendScope = {
  environment: string;
  accountId: string;
};

export function getBackendMode(): BackendMode {
  const mode = process.env.EXPO_PUBLIC_ENVIRONMENT;
  if (mode === "local" || mode === "staging" || mode === "prod") {
    return mode;
  }
  throw new Error(
    "Set EXPO_PUBLIC_ENVIRONMENT to local, staging, or prod.",
  );
}

export function resolveBackendScope(
  mode: BackendMode,
  baseUrl: string,
  accountId: string,
): BackendScope {
  if (mode !== "local" && mode !== "staging" && mode !== "prod") {
    throw new Error("Unsupported backend environment.");
  }
  const normalizedBaseUrl = baseUrl.trim().replace(/\/+$/, "");
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(normalizedBaseUrl);
  } catch {
    throw new Error("Enter a valid API base URL.");
  }
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("The API base URL must use HTTP or HTTPS.");
  }
  if (mode !== "local" && parsedUrl.protocol !== "https:") {
    throw new Error(
      `${mode === "staging" ? "Staging" : "Production"} requires HTTPS.`,
    );
  }
  if (
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error("The API base URL cannot contain credentials, query, or fragment.");
  }
  const canonicalBaseUrl = `${parsedUrl.origin}${parsedUrl.pathname.replace(/\/+$/, "")}`;

  if (!accountId.trim()) {
    throw new Error("Account ID is required.");
  }

  return {
    environment: `${mode === "local" ? "local-sam" : mode}:${canonicalBaseUrl}`,
    accountId,
  };
}
