import { readPreference, writePreference } from "../../../core/storage/preferences.ts";
import { normalizeLegacyRenameSettings, normalizeRenameSettings, RENAME_SETTINGS_SCHEMA_VERSION } from "../domain/preferences.ts";
import type { RenameSettings } from "../domain/model.ts";

const SETTINGS_KEY = "all2uri.batch-rename-settings";
const LEGACY_TEST_SETTINGS_KEY = "all2uri.node-test-settings";

function parsePreference(key: string): unknown {
  const raw = readPreference(key);
  return raw === null ? null : JSON.parse(raw) as unknown;
}

export function loadRenameSettings(): RenameSettings {
  try {
    const stored = parsePreference(SETTINGS_KEY);
    if (stored !== null && typeof stored === "object" &&
        (stored as { schemaVersion?: unknown }).schemaVersion === RENAME_SETTINGS_SCHEMA_VERSION) {
      return normalizeRenameSettings(stored);
    }
    let legacyLinkType: unknown;
    try {
      const legacyTesting = parsePreference(LEGACY_TEST_SETTINGS_KEY);
      if (legacyTesting && typeof legacyTesting === "object") {
        legacyLinkType = (legacyTesting as Record<string, unknown>).linkType;
      }
    } catch {
      // A malformed historical test preference must not block defaults or rename migration.
    }
    const settings = stored === null && typeof legacyLinkType !== "boolean"
      ? normalizeRenameSettings(null)
      : normalizeLegacyRenameSettings(stored, legacyLinkType);
    saveRenameSettings(settings);
    return settings;
  } catch {
    return normalizeRenameSettings(null);
  }
}

export function saveRenameSettings(settings: RenameSettings): void {
  writePreference(SETTINGS_KEY, JSON.stringify({
    schemaVersion: RENAME_SETTINGS_SCHEMA_VERSION,
    ...settings,
  }));
}
