import { readPreference, writePreference } from "../../../core/storage/preferences.ts";
import type { CleaningSettings } from "../domain/model.ts";
import { DEFAULT_CLEANING_SETTINGS, normalizeCleaningThreshold } from "../domain/preferences.ts";

const CLEANING_SETTINGS_STORAGE_KEY = "all2uri.cleaning-settings";
const LEGACY_NODE_TEST_SETTINGS_STORAGE_KEY = "all2uri.node-test-settings";

export function loadCleaningSettings(): CleaningSettings {
  try {
    const stored = readPreference(CLEANING_SETTINGS_STORAGE_KEY);
    if (stored !== null) {
      const parsed: unknown = JSON.parse(stored);
      if (typeof parsed === "object" && parsed !== null) {
        const candidate = parsed as Partial<CleaningSettings>;
        return {
          tcpingFailureThresholdMs: normalizeCleaningThreshold(
            candidate.tcpingFailureThresholdMs,
            DEFAULT_CLEANING_SETTINGS.tcpingFailureThresholdMs,
            120_000,
          ),
          url204FailureThresholdMs: normalizeCleaningThreshold(
            candidate.url204FailureThresholdMs,
            DEFAULT_CLEANING_SETTINGS.url204FailureThresholdMs,
            120_000,
          ),
          bandwidthFailureThresholdMbps: normalizeCleaningThreshold(
            candidate.bandwidthFailureThresholdMbps,
            DEFAULT_CLEANING_SETTINGS.bandwidthFailureThresholdMbps,
            10_000,
          ),
        };
      }
    }

    const legacy = readPreference(
      LEGACY_NODE_TEST_SETTINGS_STORAGE_KEY,
    );
    if (legacy !== null) {
      const parsed: unknown = JSON.parse(legacy);
      if (typeof parsed === "object" && parsed !== null) {
        const legacyThreshold = (parsed as Record<string, unknown>)
          .bandwidthAutoDeleteThresholdMbps;
        if (legacyThreshold !== undefined) {
          return {
            ...DEFAULT_CLEANING_SETTINGS,
            bandwidthFailureThresholdMbps: normalizeCleaningThreshold(
              legacyThreshold,
              DEFAULT_CLEANING_SETTINGS.bandwidthFailureThresholdMbps,
              10_000,
            ),
          };
        }
      }
    }
  } catch {
    // 使用默认清洗阈值继续运行。
  }
  return { ...DEFAULT_CLEANING_SETTINGS };
}

export function saveCleaningSettings(settings: CleaningSettings) {
  writePreference(
    CLEANING_SETTINGS_STORAGE_KEY,
    JSON.stringify(settings),
  );
}
