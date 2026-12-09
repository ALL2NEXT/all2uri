import type { NodeTestKind, NodeTestRequest } from "../../../shared/model/native-contracts.ts";
import { normalizeIntegerSetting } from "../../../shared/model/numeric-setting.ts";
import { DEFAULT_CUSTOM_DNS_URL, TEST_CONCURRENCY, type TestSettings } from "./settings.ts";

export type NodeTestGroup = "link" | "ip" | "all";

const LINK_QUALITY_KINDS: readonly NodeTestKind[] = ["tcping", "loss", "url204", "bandwidth"];
const BASIC_IP_KINDS: readonly NodeTestKind[] = ["entry", "exit"];

const parameters: Record<NodeTestKind, (settings: TestSettings) => Partial<NodeTestRequest>> = {
  tcping: s => ({ timeoutMs: s.tcpingTimeoutMs }),
  loss: s => ({ lossAttempts: s.lossAttempts }),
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
  const rule = TEST_CONCURRENCY[kind];
  return Math.min(total, normalizeIntegerSetting(settings[rule.key], rule));
}

export function testParameters(kind: NodeTestKind, settings: TestSettings): Partial<NodeTestRequest> {
  return parameters[kind](settings);
}

export function testEnabled(kind: NodeTestKind, settings: TestSettings): boolean {
  if (kind === "entry") return settings.ipBasicEnabled &&
    (settings.entryIpEnabled || settings.entryRegionEnabled || settings.entryTypeEnabled);
  if (kind === "exit") return settings.ipBasicEnabled &&
    (settings.exitIpEnabled || settings.exitRegionEnabled || settings.exitTypeEnabled);
  if (kind === "unlock") return settings.ipUnlockEnabled;
  return true;
}

export function testKindsForGroup(group: NodeTestGroup, settings: TestSettings): NodeTestKind[] {
  const candidates: readonly NodeTestKind[] = group === "link"
    ? LINK_QUALITY_KINDS
    : group === "ip"
      ? [
          ...(settings.ipBasicEnabled ? BASIC_IP_KINDS : []),
          ...(settings.ipUnlockEnabled ? ["unlock" as const] : []),
        ]
      : [...LINK_QUALITY_KINDS, ...BASIC_IP_KINDS, "unlock"];
  return candidates.filter(kind => testEnabled(kind, settings));
}

export function testGroupConcurrency(kinds: readonly NodeTestKind[], settings: TestSettings, total: number): number {
  if (total <= 0 || kinds.length === 0) return 0;
  return Math.min(...kinds.map(kind => testConcurrency(kind, settings, total)));
}
