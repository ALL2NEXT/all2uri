import type { CleaningSettings } from "./model.ts";

export const DEFAULT_CLEANING_SETTINGS: CleaningSettings = {
  tcpingFailureThresholdMs: 1_000,
  url204FailureThresholdMs: 1_000,
  bandwidthFailureThresholdMbps: 1,
};

export function normalizeCleaningThreshold(
  value: unknown,
  fallback: number,
  maximum: number,
): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(1, Math.round(parsed)));
}
