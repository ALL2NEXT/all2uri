import { normalizeIntegerSetting, type IntegerSetting } from "../../../shared/model/numeric-setting.ts";
import userAgents from "../../../shared/model/subscription-user-agents.json" with { type: "json" };

export type FetchConcurrencyMode = "fixed" | "percent";

export interface FetchConcurrencySetting {
  mode: FetchConcurrencyMode;
  value: number;
}

export interface RemoteRequestSettings {
  userAgent: string | null;
  concurrency: FetchConcurrencySetting;
  maxRedirects: number;
  timeoutSeconds: number;
  skipCertificateVerification: boolean;
}

export const FETCH_CONCURRENCY_RULES = {
  percent: { min: 1, max: 100, defaultValue: 10 },
  fixed: { min: 1, defaultValue: 10 },
} satisfies Record<FetchConcurrencyMode, IntegerSetting>;
export const REDIRECT_LIMIT = { min: 0, defaultValue: 5 } satisfies IntegerSetting;
export const REMOTE_TIMEOUT_SECONDS = { min: 1, defaultValue: 10 } satisfies IntegerSetting;
export const MIN_REMOTE_BATCH_BYTES = 1024 * 1024;
export const USER_AGENT_PRESETS: Readonly<Record<string, string>> = Object.fromEntries(userAgents);


export function displayUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    return `${url.protocol}//${url.host}${url.pathname}${url.search ? "?…" : ""}`;
  } catch {
    return "无效地址";
  }
}


export function resolveFetchConcurrency(
  setting: FetchConcurrencySetting,
  totalRequests: number,
): number {
  const value = normalizeIntegerSetting(setting.value, FETCH_CONCURRENCY_RULES[setting.mode]);
  const requested = setting.mode === "fixed" ? value : Math.ceil((totalRequests * value) / 100);
  return Math.min(Math.max(1, requested), Math.max(1, totalRequests));
}

export function describeFetchConcurrency(
  setting: FetchConcurrencySetting,
  totalRequests: number,
  effective: number,
): string {
  if (setting.mode === "percent") {
    return `${setting.value}% × ${totalRequests} 个远程请求，实际并发 ${effective} 个`;
  }
  return `固定 ${setting.value} 个，本次实际并发 ${effective} 个`;
}
