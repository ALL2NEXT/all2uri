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

export const MIN_FETCH_CONCURRENCY = 1;
export const MIN_REMOTE_TIMEOUT_SECONDS = 1;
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
  if (setting.mode === "fixed")
    return Math.min(setting.value, Math.max(1, totalRequests));
  const requested = Math.max(
    1,
    Math.ceil((totalRequests * setting.value) / 100),
  );
  return Math.min(requested, Math.max(1, totalRequests));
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
import userAgents from "../../../shared/model/subscription-user-agents.json" with { type: "json" };
