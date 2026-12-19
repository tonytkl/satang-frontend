// TODO: Remove this prototype credential helper when real authentication is added.
// This only selects a local test namespace; the server must verify the token.
export function getTestAccountId(token: string): string | null {
  const payload = token.trim().split(".")[1];
  if (!payload) {
    return null;
  }

  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary = globalThis.atob(padded);
    const escaped = Array.from(binary, (character) =>
      `%${character.charCodeAt(0).toString(16).padStart(2, "0")}`,
    ).join("");
    const claims: unknown = JSON.parse(decodeURIComponent(escaped));
    if (
      typeof claims === "object" &&
      claims !== null &&
      "sub" in claims &&
      typeof claims.sub === "string" &&
      claims.sub.trim()
    ) {
      return claims.sub;
    }
  } catch {
    return null;
  }

  return null;
}
