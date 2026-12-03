
import { bindSettingSwitch, bindSettingText } from "../../../shared/ui/settings-controls.ts";
import { mountModeNumberSetting, mountNumberSetting } from "../../../shared/ui/settings-number.ts";
import { failureFrom } from "../../../shared/util/failure.ts";
import { FETCH_CONCURRENCY_RULES, REDIRECT_LIMIT, REMOTE_TIMEOUT_SECONDS, resolveFetchConcurrency, type FetchConcurrencyMode } from "../domain/policy.ts";
import { remoteRequestSettings, type SubscriptionSettings } from "../domain/preferences.ts";
import type { SubscriptionElements } from "./elements.ts";

export function mountSubscriptionPreferences(
  dom: SubscriptionElements,
  initial: SubscriptionSettings,
  save: (settings: SubscriptionSettings) => void,
  setValidation: (message?: string) => void,
  isValidationVisible: () => boolean,
) {
  let settings = initial;
  let requestCount = 0;
  function update(patch: Partial<SubscriptionSettings>) {
    settings = { ...settings, ...patch };
    save(settings);
    if (isValidationVisible()) setValidation();
  }

  bindSettingSwitch(dom.remoteSubscriptionFetchEnabled, settings.enabled, (enabled) => update({ enabled }));
  bindSettingSwitch(dom.skipCertificateVerification, settings.skipCertificateVerification,
    (skipCertificateVerification) => update({ skipCertificateVerification }));

  dom.userAgentSelect.value = settings.userAgentPreset;
  dom.customUserAgent.value = settings.customUserAgent;
  dom.customUserAgentRow.hidden = settings.userAgentPreset !== "custom";
  dom.userAgentSelect.addEventListener("change", () => {
    update({ userAgentPreset: dom.userAgentSelect.value });
    dom.customUserAgentRow.hidden = settings.userAgentPreset !== "custom";
    if (!dom.customUserAgentRow.hidden) dom.customUserAgent.focus();
  });
  bindSettingText(dom.customUserAgent, () => update({ customUserAgent: dom.customUserAgent.value }));

  mountNumberSetting(dom.maxRedirects, REDIRECT_LIMIT, settings.maxRedirects,
    { unit: "次", precise: true, sliderMax: 12 }, (maxRedirects) => update({ maxRedirects }));
  mountNumberSetting(dom.remoteTimeoutSeconds, REMOTE_TIMEOUT_SECONDS, settings.timeoutSeconds,
    { unit: "秒", precise: true, sliderMax: 30, presets: [5, 10, 20] }, (timeoutSeconds) => update({ timeoutSeconds }));
  const concurrency = mountModeNumberSetting<FetchConcurrencyMode>(dom.fetchConcurrency, {
    percent: { value: "percent", title: "百分比", unit: "%", rule: FETCH_CONCURRENCY_RULES.percent },
    fixed: { value: "fixed", title: "固定数量", unit: "个", rule: FETCH_CONCURRENCY_RULES.fixed, sliderMax: 32 },
  }, settings.concurrencyMode, settings.concurrencyValues, (concurrencyMode, concurrencyValues) => {
    update({ concurrencyMode, concurrencyValues });
  }, (mode, value) => {
    const effective = Math.min(requestCount, resolveFetchConcurrency({ mode, value }, requestCount));
    return `预计并发 ${effective} 个 · 调度上限 ${requestCount} 个（本批请求数）`;
  });

  return {
    isEnabled: () => settings.enabled,
    setRequestCount(total: number) {
      requestCount = total;
      concurrency.refreshEstimate();
    },
    read() {
      try {
        return remoteRequestSettings(settings);
      } catch (error) {
        setValidation(failureFrom(error).message);
        throw error;
      }
    },
    setDisabled(disabled: boolean) {
      dom.settingsGroup.disabled = disabled;
    },
  };
}
