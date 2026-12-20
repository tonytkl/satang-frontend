export function getSyncDatabase(): Promise<never> {
  return Promise.reject(new Error("The sync database is unavailable on web."));
}
