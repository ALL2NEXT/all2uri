import { ConversionError } from "../../../shared/util/failure.ts";
import {
  MIN_FETCH_CONCURRENCY, MIN_REMOTE_TIMEOUT_SECONDS, USER_AGENT_PRESETS,
  type FetchConcurrencyMode, type FetchConcurrencySetting, type RemoteRequestSettings,
} from "../domain/policy.ts";
import type { SubscriptionElements } from "./elements.ts";

export function mountSubscriptionPreferences(
  dom: SubscriptionElements,
  setValidation: (message?: string) => void,
  isValidationVisible: () => boolean,
) {
  function syncFetchConcurrencyInput() {
    const percent = dom.fetchConcurrencyMode.value === "percent";
    dom.fetchConcurrency.title = percent
      ? "按本次远程请求数的百分比计算，实际并发不会超过本次请求数"
      : "固定并发数量";
  }
  function resolveUserAgent(): string | null {
    const preset = dom.userAgentSelect.value;
    if (preset === "auto") return null;
    if (preset === "custom") {
      const custom = dom.customUserAgent.value.trim();
      if (!custom) {
        setValidation("已选择自定义 User-Agent，但输入内容为空。");
        dom.customUserAgent.focus();
        throw new ConversionError(
          "invalid_user_agent",
          "自定义 User-Agent 不能为空。",
        );
      }
      if (/[\r\n]/.test(custom)) {
        setValidation("User-Agent 不能包含换行。");
        dom.customUserAgent.focus();
        throw new ConversionError(
          "invalid_user_agent",
          "User-Agent 格式无效。",
        );
      }
      return custom;
    }
    return USER_AGENT_PRESETS[preset] ?? null;
  }

  function resolveMaxRedirects(): number {
    const maxRedirects = dom.maxRedirects.valueAsNumber;
    if (!Number.isInteger(maxRedirects) || maxRedirects < 0) {
      setValidation("最大重定向次数必须是大于等于 0 的整数。");
      dom.maxRedirects.focus();
      throw new ConversionError("invalid_redirect_limit", "重定向设置无效。");
    }
    return maxRedirects;
  }

  function resolveRemoteTimeoutSeconds(): number {
    const timeoutSeconds = dom.remoteTimeoutSeconds.valueAsNumber;
    if (
      !Number.isInteger(timeoutSeconds) ||
      timeoutSeconds < MIN_REMOTE_TIMEOUT_SECONDS
    ) {
      setValidation(
        `远程订阅超时必须是大于等于 ${MIN_REMOTE_TIMEOUT_SECONDS} 秒的整数。`,
      );
      dom.remoteTimeoutSeconds.focus();
      throw new ConversionError("invalid_timeout", "远程订阅超时设置无效。");
    }
    return timeoutSeconds;
  }

  function resolveFetchConcurrencySetting(): FetchConcurrencySetting {
    const mode: FetchConcurrencyMode =
      dom.fetchConcurrencyMode.value === "percent" ? "percent" : "fixed";
    const value = dom.fetchConcurrency.valueAsNumber;
    if (!Number.isInteger(value) || value < MIN_FETCH_CONCURRENCY) {
      setValidation(`并发数值必须是大于等于 ${MIN_FETCH_CONCURRENCY} 的整数。`);
      dom.fetchConcurrency.focus();
      throw new ConversionError("invalid_concurrency", "并发设置无效。");
    }
    return { mode, value };
  }


  const clearValidation = () => { if (isValidationVisible()) setValidation(); };
  syncFetchConcurrencyInput();
  dom.fetchConcurrencyMode.addEventListener("change", () => {
    syncFetchConcurrencyInput();
    clearValidation();
  });
  for (const input of [dom.fetchConcurrency, dom.maxRedirects, dom.remoteTimeoutSeconds]) {
    input.addEventListener("input", clearValidation);
  }
  dom.userAgentSelect.addEventListener("change", () => {
    dom.customUserAgent.hidden = dom.userAgentSelect.value !== "custom";
    if (!dom.customUserAgent.hidden) dom.customUserAgent.focus();
  });

  return {
    isEnabled: () => dom.remoteSubscriptionFetchEnabled.checked,
    read(): RemoteRequestSettings {
      return {
        userAgent: resolveUserAgent(), concurrency: resolveFetchConcurrencySetting(),
        maxRedirects: resolveMaxRedirects(), timeoutSeconds: resolveRemoteTimeoutSeconds(),
        skipCertificateVerification: dom.skipCertificateVerification.checked,
      };
    },
    setDisabled(disabled: boolean) {
      for (const control of Object.values(dom)) control.disabled = disabled;
    },
  };
}
