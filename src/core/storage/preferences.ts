export function readPreference(key: string): string | null {
  return globalThis.localStorage.getItem(key);
}

export function writePreference(key: string, value: string): void {
  try {
    globalThis.localStorage.setItem(key, value);
  } catch {
    // The owning module still applies the setting for the current session.
  }
}
