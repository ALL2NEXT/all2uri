import type { NodeTestKind } from "../../../shared/model/native-contracts.ts";
import type { LinkDetectionSettings, UnlockServiceDefinition } from "./model.ts";

export type ConcurrencyMode = "count" | "percent";
type EntryDnsMode = "system" | "cloudflare" | "google" | "custom";
type IpFamilyMode = "all" | "ipv4" | "ipv6";
type ExitIpFamilyMode = "auto" | "ipv4" | "ipv6";

export interface TestSettings extends LinkDetectionSettings {
  tcpingTimeoutMs: number;
  tcpingConcurrencyMode: ConcurrencyMode;
  tcpingConcurrency: number;

  url204: string;
  url204Backup: string;
  url204WarmupTimeoutMs: number;
  url204MeasurementTimeoutMs: number;
  url204ConcurrencyMode: ConcurrencyMode;
  url204Concurrency: number;

  bandwidthUrl: string;
  bandwidthDurationMs: number;
  bandwidthStreams: number;
  bandwidthConcurrencyMode: ConcurrencyMode;
  bandwidthConcurrency: number;

  entryConcurrencyMode: ConcurrencyMode;
  entryConcurrency: number;
  entryDnsMode: EntryDnsMode;
  entryDnsUrl: string;
  entryIpFamily: IpFamilyMode;
  entryDnsTimeoutMs: number;
  entryDnsRetries: number;
  exitConcurrencyMode: ConcurrencyMode;
  exitConcurrency: number;
  exitIpFamily: ExitIpFamilyMode;
  exitIpSources: string[];
  exitIpTimeoutMs: number;
  exitIpRetries: number;

  unlockConcurrencyMode: ConcurrencyMode;
  unlockConcurrency: number;
  unlockRequestConcurrency: number;
  unlockServiceTimeoutMs: number;
  unlockTestIds: string[];
}

export const DEFAULT_204_URL = "https://www.google.com/generate_204";
export const DEFAULT_204_BACKUP_URL = "https://www.gstatic.com/generate_204";
export const DEFAULT_BANDWIDTH_URL = "https://speed.cloudflare.com/__down?bytes=25000000";

export const TEST_KINDS: NodeTestKind[] = ["tcping", "url204", "bandwidth", "entry", "exit", "unlock"];
export const EXIT_IP_SOURCES = [
  { id: "ipify_ipv4", label: "ipify IPv4", url: "https://api.ipify.org", family: "ipv4" },
  { id: "ipify_ipv6", label: "ipify IPv6", url: "https://api6.ipify.org", family: "ipv6" },
  { id: "ipify_dual", label: "ipify 双栈", url: "https://api64.ipify.org", family: "dual" },
] as const;
const DEFAULT_EXIT_IP_SOURCE_IDS = EXIT_IP_SOURCES.map(source => source.id);
export const UNLOCK_SERVICES: UnlockServiceDefinition[] = [
  { id: "google_cn", name: "Google \u9001\u4e2d\u68c0\u6d4b", category: "network" },
  { id: "chatgpt", name: "ChatGPT / OpenAI", category: "ai" },
  { id: "copilot", name: "Microsoft Copilot", category: "ai" },
  { id: "claude", name: "Claude", category: "ai" },
  { id: "gemini", name: "Google Gemini", category: "ai" },
  { id: "llama", name: "Meta Llama API", category: "ai" },
  { id: "perplexity", name: "Perplexity", category: "ai" },
  { id: "sora", name: "Sora", category: "ai" },
  { id: "grok", name: "Grok", category: "ai" },
  { id: "netflix", name: "Netflix", category: "streaming" },
  { id: "disney", name: "Disney+", category: "streaming" },
  { id: "bilibili", name: "\u54d4\u54e9\u54d4\u54e9\u6e2f\u6fb3\u53f0", category: "streaming" },
  { id: "dazn", name: "DAZN", category: "streaming" },
  { id: "abema", name: "AbemaTV", category: "streaming" },
  { id: "bahamut", name: "\u5df4\u54c8\u59c6\u7279\u52a8\u753b\u75af", category: "streaming" },
  { id: "max", name: "Max (HBO)", category: "streaming" },
  { id: "prime", name: "Prime Video", category: "streaming" },
  { id: "youtube", name: "YouTube Premium", category: "streaming" },
  { id: "tiktok", name: "TikTok", category: "streaming" },
  { id: "steam", name: "Steam \u5546\u5e97\u533a", category: "other" },
  { id: "spotify", name: "Spotify", category: "other" },
  { id: "wikipedia", name: "Wikipedia", category: "other" },
];
const LEGACY_DEFAULT_UNLOCK_IDS = [
  "google_cn", "chatgpt", "claude", "gemini", "netflix", "disney", "max", "prime",
  "youtube", "tiktok", "spotify", "wikipedia",
];
export const DEFAULT_UNLOCK_IDS = UNLOCK_SERVICES.map(item => item.id);
export const SETTINGS_SCHEMA_VERSION = 7;

export function clampNumber(value: string, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function concurrencyMode(value: unknown): ConcurrencyMode {
  return value === "count" ? "count" : "percent";
}

function defaultSettings(): TestSettings {
  return {
    tcpingTimeoutMs: 2_000,
    tcpingConcurrencyMode: "percent",
    tcpingConcurrency: 30,
    url204: DEFAULT_204_URL,
    url204Backup: DEFAULT_204_BACKUP_URL,
    url204WarmupTimeoutMs: 4_000,
    url204MeasurementTimeoutMs: 1_000,
    url204ConcurrencyMode: "percent",
    url204Concurrency: 30,
    bandwidthUrl: DEFAULT_BANDWIDTH_URL,
    bandwidthDurationMs: 3_000,
    bandwidthStreams: 4,
    bandwidthConcurrencyMode: "percent",
    bandwidthConcurrency: 10,
    entryIpEnabled: true,
    entryRegionEnabled: true,
    entryTypeEnabled: true,
    entryConcurrencyMode: "percent",
    entryConcurrency: 30,
    entryDnsMode: "system",
    entryDnsUrl: "https://cloudflare-dns.com/dns-query",
    entryIpFamily: "all",
    entryDnsTimeoutMs: 5_000,
    entryDnsRetries: 0,
    exitConcurrencyMode: "percent",
    exitConcurrency: 30,
    exitIpEnabled: true,
    exitRegionEnabled: true,
    exitTypeEnabled: true,
    exitIpFamily: "auto",
    exitIpSources: [...DEFAULT_EXIT_IP_SOURCE_IDS],
    exitIpTimeoutMs: 10_000,
    exitIpRetries: 0,
    unlockConcurrencyMode: "percent",
    unlockConcurrency: 30,
    unlockRequestConcurrency: 4,
    unlockServiceTimeoutMs: 3_000,
    unlockTestIds: [...DEFAULT_UNLOCK_IDS],
  };
}

export function normalizeTestSettings(value: unknown): TestSettings {
  const fallback = defaultSettings();
  try {
    if (value === null || typeof value !== "object") return fallback;
    const parsed = { ...value } as Partial<TestSettings> & Record<string, unknown>;
    const storedSettingsVersion = typeof parsed.schemaVersion === "number" ? parsed.schemaVersion : 1;
    const legacyTimeout = parsed.timeoutMs;
    const legacyConcurrency = parsed.concurrency;
    const selectedIds = Array.isArray(parsed.unlockTestIds)
      ? parsed.unlockTestIds.filter((id): id is string => typeof id === "string" && UNLOCK_SERVICES.some(service => service.id === id))
      : fallback.unlockTestIds;
    const unlockTestIds = selectedIds.length === LEGACY_DEFAULT_UNLOCK_IDS.length
      && LEGACY_DEFAULT_UNLOCK_IDS.every(id => selectedIds.includes(id))
      ? [...DEFAULT_UNLOCK_IDS]
      : selectedIds.length ? selectedIds : [...DEFAULT_UNLOCK_IDS];
    if (storedSettingsVersion < 2) {
      // 仅迁移与旧默认值完全相同的字段，保留用户主动修改过的参数。
      if (parsed.tcpingTimeoutMs === 1_000) parsed.tcpingTimeoutMs = fallback.tcpingTimeoutMs;
      if (parsed.bandwidthConcurrencyMode === "percent" && parsed.bandwidthConcurrency === 3) {
        parsed.bandwidthConcurrency = fallback.bandwidthConcurrency;
      }
      if (parsed.linkTypeConcurrencyMode === "count" && parsed.linkTypeConcurrency === 3) {
        parsed.linkTypeConcurrencyMode = fallback.entryConcurrencyMode;
        parsed.linkTypeConcurrency = fallback.entryConcurrency;
      }
      if (parsed.unlockConcurrencyMode === "count" && parsed.unlockConcurrency === 3) {
        parsed.unlockConcurrencyMode = fallback.unlockConcurrencyMode;
        parsed.unlockConcurrency = fallback.unlockConcurrency;
      }
      if (parsed.unlockServiceTimeoutMs === 12_000) parsed.unlockServiceTimeoutMs = fallback.unlockServiceTimeoutMs;
    }
    const savedBandwidthConcurrencyMode = concurrencyMode(parsed.bandwidthConcurrencyMode ?? fallback.bandwidthConcurrencyMode);
    const savedBandwidthConcurrencyMax = savedBandwidthConcurrencyMode === "percent" ? 100 : 3;
    const savedEntryConcurrencyMode = concurrencyMode(parsed.entryConcurrencyMode ?? parsed.linkTypeConcurrencyMode ?? fallback.entryConcurrencyMode);
    const savedExitConcurrencyMode = concurrencyMode(parsed.exitConcurrencyMode ?? parsed.linkTypeConcurrencyMode ?? fallback.exitConcurrencyMode);
    const savedExitIpSources = Array.isArray(parsed.exitIpSources)
      ? [...new Set(parsed.exitIpSources.filter((id): id is string => typeof id === "string" && EXIT_IP_SOURCES.some(source => source.id === id)))]
      : [...fallback.exitIpSources];
    const settings: TestSettings = {
      tcpingTimeoutMs: clampNumber(String(parsed.tcpingTimeoutMs ?? legacyTimeout ?? fallback.tcpingTimeoutMs), fallback.tcpingTimeoutMs, 500, 120_000),
      tcpingConcurrencyMode: concurrencyMode(parsed.tcpingConcurrencyMode ?? fallback.tcpingConcurrencyMode),
      tcpingConcurrency: clampNumber(String(parsed.tcpingConcurrency ?? legacyConcurrency ?? fallback.tcpingConcurrency), fallback.tcpingConcurrency, 1, 512),
      url204: typeof parsed.url204 === "string" && parsed.url204.trim() ? parsed.url204.trim() : fallback.url204,
      url204Backup: typeof parsed.url204Backup === "string" ? parsed.url204Backup.trim() : fallback.url204Backup,
      url204WarmupTimeoutMs: clampNumber(String(parsed.url204WarmupTimeoutMs ?? fallback.url204WarmupTimeoutMs), fallback.url204WarmupTimeoutMs, 1_000, 120_000),
      url204MeasurementTimeoutMs: clampNumber(String(parsed.url204MeasurementTimeoutMs ?? fallback.url204MeasurementTimeoutMs), fallback.url204MeasurementTimeoutMs, 1_000, 120_000),
      url204ConcurrencyMode: concurrencyMode(parsed.url204ConcurrencyMode ?? fallback.url204ConcurrencyMode),
      url204Concurrency: clampNumber(String(parsed.url204Concurrency ?? legacyConcurrency ?? fallback.url204Concurrency), fallback.url204Concurrency, 1, 512),
      bandwidthUrl: typeof parsed.bandwidthUrl === "string" && parsed.bandwidthUrl.trim() ? parsed.bandwidthUrl.trim() : fallback.bandwidthUrl,
      bandwidthDurationMs: clampNumber(String(parsed.bandwidthDurationMs ?? fallback.bandwidthDurationMs), fallback.bandwidthDurationMs, 1_000, 60_000),
      bandwidthStreams: clampNumber(String(parsed.bandwidthStreams ?? fallback.bandwidthStreams), fallback.bandwidthStreams, 1, 8),
      bandwidthConcurrencyMode: savedBandwidthConcurrencyMode,
      bandwidthConcurrency: clampNumber(String(parsed.bandwidthConcurrency ?? legacyConcurrency ?? fallback.bandwidthConcurrency), fallback.bandwidthConcurrency, 1, savedBandwidthConcurrencyMax),
      entryIpEnabled: typeof parsed.entryIpEnabled === "boolean" ? parsed.entryIpEnabled : fallback.entryIpEnabled,
      entryRegionEnabled: typeof parsed.entryRegionEnabled === "boolean" ? parsed.entryRegionEnabled : fallback.entryRegionEnabled,
      entryTypeEnabled: typeof parsed.entryTypeEnabled === "boolean" ? parsed.entryTypeEnabled : fallback.entryTypeEnabled,
      entryConcurrencyMode: savedEntryConcurrencyMode,
      entryConcurrency: clampNumber(String(parsed.entryConcurrency ?? parsed.linkTypeConcurrency ?? fallback.entryConcurrency), fallback.entryConcurrency, 1, savedEntryConcurrencyMode === "percent" ? 100 : 32),
      entryDnsMode: parsed.entryDnsMode === "cloudflare" || parsed.entryDnsMode === "google" || parsed.entryDnsMode === "custom" ? parsed.entryDnsMode : fallback.entryDnsMode,
      entryDnsUrl: typeof parsed.entryDnsUrl === "string" && parsed.entryDnsUrl.trim() ? parsed.entryDnsUrl.trim() : fallback.entryDnsUrl,
      entryIpFamily: parsed.entryIpFamily === "ipv4" || parsed.entryIpFamily === "ipv6" ? parsed.entryIpFamily : fallback.entryIpFamily,
      entryDnsTimeoutMs: clampNumber(String(parsed.entryDnsTimeoutMs ?? fallback.entryDnsTimeoutMs), fallback.entryDnsTimeoutMs, 1_000, 30_000),
      entryDnsRetries: clampNumber(String(parsed.entryDnsRetries ?? fallback.entryDnsRetries), fallback.entryDnsRetries, 0, 5),
      exitConcurrencyMode: savedExitConcurrencyMode,
      exitConcurrency: clampNumber(String(parsed.exitConcurrency ?? parsed.linkTypeConcurrency ?? fallback.exitConcurrency), fallback.exitConcurrency, 1, savedExitConcurrencyMode === "percent" ? 100 : 32),
      exitIpEnabled: typeof parsed.exitIpEnabled === "boolean" ? parsed.exitIpEnabled : fallback.exitIpEnabled,
      exitRegionEnabled: typeof parsed.exitRegionEnabled === "boolean" ? parsed.exitRegionEnabled : fallback.exitRegionEnabled,
      exitTypeEnabled: typeof parsed.exitTypeEnabled === "boolean" ? parsed.exitTypeEnabled : fallback.exitTypeEnabled,
      exitIpFamily: parsed.exitIpFamily === "ipv4" || parsed.exitIpFamily === "ipv6" ? parsed.exitIpFamily : fallback.exitIpFamily,
      exitIpSources: savedExitIpSources.length ? savedExitIpSources : [...fallback.exitIpSources],
      exitIpTimeoutMs: clampNumber(String(parsed.exitIpTimeoutMs ?? fallback.exitIpTimeoutMs), fallback.exitIpTimeoutMs, 1_000, 30_000),
      exitIpRetries: clampNumber(String(parsed.exitIpRetries ?? fallback.exitIpRetries), fallback.exitIpRetries, 0, 5),
      unlockConcurrencyMode: concurrencyMode(parsed.unlockConcurrencyMode ?? fallback.unlockConcurrencyMode),
      unlockConcurrency: clampNumber(String(parsed.unlockConcurrency ?? fallback.unlockConcurrency), fallback.unlockConcurrency, 1, 512),
      unlockRequestConcurrency: clampNumber(String(parsed.unlockRequestConcurrency ?? fallback.unlockRequestConcurrency), fallback.unlockRequestConcurrency, 1, 12),
      unlockServiceTimeoutMs: clampNumber(String(parsed.unlockServiceTimeoutMs ?? fallback.unlockServiceTimeoutMs), fallback.unlockServiceTimeoutMs, 1_000, 120_000),
      unlockTestIds,
    };
    return settings;
  } catch {
    return fallback;
  }
}
