import type { NodeTestKind, NodeTestRequest } from "../../../shared/model/native-contracts.ts";
import type { LinkDetectionSettings } from "./model.ts";
import type { ConcurrencyMode, TestSettings } from "./settings.ts";

interface TestPlan {
  concurrency: (settings: TestSettings) => [ConcurrencyMode, number, number];
  parameters: (settings: TestSettings) => Partial<NodeTestRequest>;
}

const plans: Record<NodeTestKind, TestPlan> = {
  tcping: {
    concurrency: s => [s.tcpingConcurrencyMode, s.tcpingConcurrency, 32],
    parameters: s => ({ timeoutMs: s.tcpingTimeoutMs }),
  },
  url204: {
    concurrency: s => [s.url204ConcurrencyMode, s.url204Concurrency, 32],
    parameters: s => ({
      url: s.url204, backupUrl: s.url204Backup, timeoutMs: s.url204MeasurementTimeoutMs,
      warmupTimeoutMs: s.url204WarmupTimeoutMs, measurementTimeoutMs: s.url204MeasurementTimeoutMs,
    }),
  },
  bandwidth: {
    concurrency: s => [s.bandwidthConcurrencyMode, s.bandwidthConcurrency, 3],
    parameters: s => ({
      url: s.bandwidthUrl, timeoutMs: s.bandwidthDurationMs + 6_000,
      durationMs: s.bandwidthDurationMs, bandwidthStreams: s.bandwidthStreams,
    }),
  },
  entry: {
    concurrency: s => [s.entryConcurrencyMode, s.entryConcurrency, 32],
    parameters: s => ({
      timeoutMs: s.entryDnsTimeoutMs, entryIpFamily: s.entryIpFamily,
      entryDnsRetries: s.entryDnsRetries, detectCdnType: s.entryTypeEnabled,
      entryDnsUrl: {
        system: null, cloudflare: "https://cloudflare-dns.com/dns-query",
        google: "https://dns.google/resolve", custom: s.entryDnsUrl,
      }[s.entryDnsMode],
    }),
  },
  exit: {
    concurrency: s => [s.exitConcurrencyMode, s.exitConcurrency, 32],
    parameters: s => ({
      timeoutMs: s.exitIpTimeoutMs, exitIpFamily: s.exitIpFamily, exitIpSources: s.exitIpSources,
      exitIpRetries: s.exitIpRetries, detectCdnType: s.exitTypeEnabled,
    }),
  },
  unlock: {
    concurrency: s => [s.unlockConcurrencyMode, s.unlockConcurrency, 32],
    parameters: s => ({
      timeoutMs: s.unlockServiceTimeoutMs, unlockServiceIds: s.unlockTestIds,
      unlockRequestConcurrency: s.unlockRequestConcurrency,
    }),
  },
};

export function testConcurrency(kind: NodeTestKind, settings: TestSettings, total: number): number {
  const [mode, value, limit] = plans[kind].concurrency(settings);
  const target = mode === "percent" ? Math.ceil(total * value / 100) : value;
  return Math.min(limit, Math.max(1, target));
}

export function testParameters(kind: NodeTestKind, settings: TestSettings): Partial<NodeTestRequest> {
  return plans[kind].parameters(settings);
}

export function testEnabled(kind: string, settings: LinkDetectionSettings): boolean {
  if (kind === "entry") return settings.entryIpEnabled || settings.entryRegionEnabled || settings.entryTypeEnabled;
  if (kind === "exit") return settings.exitIpEnabled || settings.exitRegionEnabled || settings.exitTypeEnabled;
  return true;
}
