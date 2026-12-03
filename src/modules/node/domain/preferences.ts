
import { normalizeIntegerSetting, type IntegerSetting } from "../../../shared/model/numeric-setting.ts";
import type { CleaningSettings } from "./model.ts";

export const CLEANING_THRESHOLD_SETTINGS = {
  tcpingFailureThresholdMs: { min: 1, max: 120_000, defaultValue: 1_000 },
  url204FailureThresholdMs: { min: 1, max: 120_000, defaultValue: 1_000 },
  bandwidthFailureThresholdMbps: { min: 1, max: 10_000, defaultValue: 1 },
} satisfies Record<keyof CleaningSettings, IntegerSetting>;

export function normalizeCleaningSettings(input: Partial<Record<keyof CleaningSettings, unknown>> = {}): CleaningSettings {
  return {
    tcpingFailureThresholdMs: normalizeIntegerSetting(input.tcpingFailureThresholdMs, CLEANING_THRESHOLD_SETTINGS.tcpingFailureThresholdMs),
    url204FailureThresholdMs: normalizeIntegerSetting(input.url204FailureThresholdMs, CLEANING_THRESHOLD_SETTINGS.url204FailureThresholdMs),
    bandwidthFailureThresholdMbps: normalizeIntegerSetting(input.bandwidthFailureThresholdMbps, CLEANING_THRESHOLD_SETTINGS.bandwidthFailureThresholdMbps),
  };
}
