import { getElement } from "../../../shared/ui/element.ts";

export function getSubscriptionElements() {
  return {
    userAgentSelect: getElement<HTMLSelectElement>("user-agent-select"),
    customUserAgent: getElement<HTMLInputElement>("custom-user-agent"),
    remoteSubscriptionFetchEnabled: getElement<HTMLInputElement>(
      "remote-subscription-fetch-enabled",
    ),
    fetchConcurrency: getElement<HTMLInputElement>("fetch-concurrency"),
    fetchConcurrencyMode: getElement<HTMLSelectElement>("fetch-concurrency-mode"),
    maxRedirects: getElement<HTMLInputElement>("max-redirects"),
    remoteTimeoutSeconds: getElement<HTMLInputElement>("remote-timeout-seconds"),
    skipCertificateVerification: getElement<HTMLInputElement>(
      "skip-certificate-verification",
    ),
  };
}

export type SubscriptionElements = ReturnType<typeof getSubscriptionElements>;
