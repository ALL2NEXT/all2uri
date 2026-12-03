
import { readPreference, writePreference } from "../../../core/storage/preferences.ts";
import type { CleaningSettings } from "../domain/model.ts";
import { normalizeCleaningSettings } from "../domain/preferences.ts";

const CLEANING_SETTINGS_STORAGE_KEY = "all2uri.cleaning-settings";
const LEGACY_NODE_TEST_SETTINGS_STORAGE_KEY = "all2uri.node-test-settings";

export function loadCleaningSettings(): CleaningSettings {
  try {
    const stored = readPreference(CLEANING_SETTINGS_STORAGE_KEY);
    if (stored !== null) {
      const parsed: unknown = JSON.parse(stored);
      if (typeof parsed === "object" && parsed !== null) {
        return normalizeCleaningSettings(parsed as Partial<CleaningSettings>);
      }
    }

    const legacy = readPreference(LEGACY_NODE_TEST_SETTINGS_STORAGE_KEY);
    if (legacy !== null) {
      const parsed: unknown = JSON.parse(legacy);
      if (typeof parsed === "object" && parsed !== null) {
        const legacyThreshold = (parsed as Record<string, unknown>).bandwidthAutoDeleteThresholdMbps;
        if (legacyThreshold !== undefined) {
          const settings = normalizeCleaningSettings({
            bandwidthFailureThresholdMbps: legacyThreshold,
          });
          saveCleaningSettings(settings);
          return settings;
        }
      }
    }
  } catch {
    // 使用默认清洗阈值继续运行。
  }
  return normalizeCleaningSettings();
}

export function saveCleaningSettings(settings: CleaningSettings) {
  writePreference(CLEANING_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}
