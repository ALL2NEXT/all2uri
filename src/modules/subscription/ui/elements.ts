
import { getElement } from "../../../shared/ui/element.ts";

export function getSubscriptionElements() {
  return {
    settingsGroup: getElement<HTMLFieldSetElement>("settings-remote-fetch-title"),
    remoteFetchOptions: getElement<HTMLFieldSetElement>("remote-fetch-options"),
    userAgentSelect: getElement<HTMLSelectElement>("user-agent-select"),
    customUserAgent: getElement<HTMLInputElement>("custom-user-agent"),
    customUserAgentRow: getElement("custom-user-agent-row"),
    remoteSubscriptionFetchEnabled: getElement<HTMLInputElement>("remote-subscription-fetch-enabled"),
    settingsSummary: getElement<HTMLOutputElement>("remote-fetch-summary"),
    fetchConcurrency: getElement("fetch-concurrency"),
    maxRedirects: getElement("max-redirects"),
    remoteTimeoutSeconds: getElement("remote-timeout-seconds"),
    skipCertificateVerification: getElement<HTMLInputElement>("skip-certificate-verification"),
  };
}

export type SubscriptionElements = ReturnType<typeof getSubscriptionElements>;
