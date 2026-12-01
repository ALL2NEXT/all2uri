import { readPreference, writePreference } from "../../../core/storage/preferences.ts";
import type { BatchRenameSettings, CleaningSettings } from "../domain/model.ts";
import { DEFAULT_CLEANING_SETTINGS, normalizeCleaningThreshold } from "../domain/preferences.ts";

const BATCH_RENAME_SETTINGS_STORAGE_KEY = "all2uri.batch-rename-settings";
const CLEANING_SETTINGS_STORAGE_KEY = "all2uri.cleaning-settings";
const LEGACY_NODE_TEST_SETTINGS_STORAGE_KEY = "all2uri.node-test-settings";

const DEFAULT_BATCH_RENAME_SETTINGS: BatchRenameSettings = {
  region: true,
  entry: true,
  exit: true,
  tcping: true,
  url204: true,
  averageSpeed: true,
  peakSpeed: false,
  unlockSummary: false,
  keepOriginalName: true,
};

export function loadBatchRenameSettings(): BatchRenameSettings {
  const fallback = DEFAULT_BATCH_RENAME_SETTINGS;
  try {
    const stored = readPreference(
      BATCH_RENAME_SETTINGS_STORAGE_KEY,
    );
    if (stored === null) return { ...fallback };
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null) return { ...fallback };
    const candidate = parsed as Partial<BatchRenameSettings> & {
      linkType?: unknown;
    };
    const legacyLinkType =
      typeof candidate.linkType === "boolean"
        ? candidate.linkType
        : fallback.entry;
    return {
      region:
        typeof candidate.region === "boolean"
          ? candidate.region
          : fallback.region,
      entry:
        typeof candidate.entry === "boolean" ? candidate.entry : legacyLinkType,
      exit:
        typeof candidate.exit === "boolean" ? candidate.exit : legacyLinkType,
      tcping:
        typeof candidate.tcping === "boolean"
          ? candidate.tcping
          : fallback.tcping,
      url204:
        typeof candidate.url204 === "boolean"
          ? candidate.url204
          : fallback.url204,
      averageSpeed:
        typeof candidate.averageSpeed === "boolean"
          ? candidate.averageSpeed
          : fallback.averageSpeed,
      peakSpeed:
        typeof candidate.peakSpeed === "boolean"
          ? candidate.peakSpeed
          : fallback.peakSpeed,
      unlockSummary:
        typeof candidate.unlockSummary === "boolean"
          ? candidate.unlockSummary
          : fallback.unlockSummary,
      keepOriginalName:
        typeof candidate.keepOriginalName === "boolean"
          ? candidate.keepOriginalName
          : fallback.keepOriginalName,
    };
  } catch {
    return { ...fallback };
  }
}

export function saveBatchRenameSettings(settings: BatchRenameSettings) {
  writePreference(
    BATCH_RENAME_SETTINGS_STORAGE_KEY,
    JSON.stringify(settings),
  );
}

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
