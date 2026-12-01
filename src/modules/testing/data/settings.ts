import { readPreference, writePreference } from "../../../core/storage/preferences.ts";
import { normalizeTestSettings, SETTINGS_SCHEMA_VERSION, type TestSettings } from "../domain/settings.ts";

const SETTINGS_KEY = "all2uri.node-test-settings";

export function loadSettings(): TestSettings {
  try {
    const raw = readPreference(SETTINGS_KEY);
    if (!raw) return normalizeTestSettings(null);
    const parsed = JSON.parse(raw) as { schemaVersion?: unknown } | null;
    const settings = normalizeTestSettings(parsed);
    const version = parsed?.schemaVersion;
    if (parsed !== null && (typeof version !== "number" || version < SETTINGS_SCHEMA_VERSION)) saveSettings(settings);
    return settings;
  } catch {
    return normalizeTestSettings(null);
  }
}

export function saveSettings(settings: TestSettings): void {
  writePreference(SETTINGS_KEY, JSON.stringify({ ...settings, schemaVersion: SETTINGS_SCHEMA_VERSION }));
}
