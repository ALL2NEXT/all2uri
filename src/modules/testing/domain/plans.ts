import type { NodeTestKind, NodeTestRequest } from "../../../shared/model/native-contracts.ts";
import { normalizeIntegerSetting } from "../../../shared/model/numeric-setting.ts";
import type { LinkDetectionSettings } from "./model.ts";
import { DEFAULT_CUSTOM_DNS_URL, TEST_CONCURRENCY, testConcurrencyRule, type TestSettings } from "./settings.ts";

const parameters: Record<NodeTestKind, (settings: TestSettings) => Partial<NodeTestRequest>> = {
  tcping: s => ({ timeoutMs: s.tcpingTimeoutMs }),
  url204: s => ({
    url: s.url204, backupUrl: s.url204Backup, timeoutMs: s.url204MeasurementTimeoutMs,
    warmupTimeoutMs: s.url204WarmupTimeoutMs, measurementTimeoutMs: s.url204MeasurementTimeoutMs,
  }),
  bandwidth: s => ({
    url: s.bandwidthUrl, timeoutMs: s.bandwidthDurationMs + 6_000,
    durationMs: s.bandwidthDurationMs, bandwidthStreams: s.bandwidthStreams,
  }),
  entry: s => ({
    timeoutMs: s.entryDnsTimeoutMs, entryIpFamily: s.entryIpFamily,
    entryDnsRetries: s.entryDnsRetries, detectCdnType: s.entryTypeEnabled,
    entryDnsUrl: {
      system: null, cloudflare: DEFAULT_CUSTOM_DNS_URL,
      google: "https://dns.google/resolve", custom: s.entryDnsUrl,
    }[s.entryDnsMode],
  }),
  exit: s => ({
    timeoutMs: s.exitIpTimeoutMs, exitIpFamily: s.exitIpFamily,
    exitIpSources: s.exitIpSourcesCustomOrder ? s.exitIpSources : null,
    exitIpRetries: s.exitIpRetries, detectCdnType: s.exitTypeEnabled,
  }),
  unlock: s => ({
    timeoutMs: s.unlockServiceTimeoutMs, unlockServiceIds: s.unlockTestIds,
    unlockRequestConcurrency: s.unlockRequestConcurrency,
  }),
};

export function testConcurrency(kind: NodeTestKind, settings: TestSettings, total: number): number {
  const { mode: modeKey, value: valueKey, limit } = TEST_CONCURRENCY[kind];
  const mode = settings[modeKey];
  const value = normalizeIntegerSetting(settings[valueKey], testConcurrencyRule(kind, mode));
  const target = mode === "percent" ? Math.ceil(total * value / 100) : value;
  return Math.min(limit, Math.max(1, target));
}

export function testParameters(kind: NodeTestKind, settings: TestSettings): Partial<NodeTestRequest> {
  return parameters[kind](settings);
}

export function testEnabled(kind: string, settings: LinkDetectionSettings): boolean {
  if (kind === "entry") return settings.entryIpEnabled || settings.entryRegionEnabled || settings.entryTypeEnabled;
  if (kind === "exit") return settings.exitIpEnabled || settings.exitRegionEnabled || settings.exitTypeEnabled;
  return true;
}
