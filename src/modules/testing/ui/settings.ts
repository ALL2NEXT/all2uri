import { getElement as byId } from "../../../shared/ui/element.ts";
import {
  clampNumber, concurrencyMode, DEFAULT_204_URL, DEFAULT_BANDWIDTH_URL,
  DEFAULT_UNLOCK_IDS, EXIT_IP_SOURCES, UNLOCK_SERVICES, type TestSettings,
} from "../domain/settings.ts";


export function bindTestSettings(initial: TestSettings, onChange: (settings: TestSettings) => void, setStatus: (text: string) => void) {
  const tcpingTimeout = byId<HTMLInputElement>("node-test-tcping-timeout");
  const tcpingConcurrency = byId<HTMLInputElement>("node-test-tcping-concurrency");
  const tcpingMode = byId<HTMLSelectElement>("node-test-tcping-concurrency-mode");
  const url204 = byId<HTMLInputElement>("node-test-url204");
  const url204Backup = byId<HTMLInputElement>("node-test-url204-backup");
  const url204Warmup = byId<HTMLInputElement>("node-test-url204-warmup-timeout");
  const url204Measurement = byId<HTMLInputElement>("node-test-url204-measurement-timeout");
  const url204Concurrency = byId<HTMLInputElement>("node-test-url204-concurrency");
  const url204Mode = byId<HTMLSelectElement>("node-test-url204-concurrency-mode");
  const bandwidthUrl = byId<HTMLInputElement>("node-test-bandwidth-url");
  const bandwidthDuration = byId<HTMLInputElement>("node-test-bandwidth-duration");
  const bandwidthStreams = byId<HTMLInputElement>("node-test-bandwidth-streams");
  const bandwidthConcurrency = byId<HTMLInputElement>("node-test-bandwidth-concurrency");
  const bandwidthMode = byId<HTMLSelectElement>("node-test-bandwidth-concurrency-mode");
  const entryDnsMode = byId<HTMLSelectElement>("node-test-entry-dns-mode");
  const entryIpEnabled = byId<HTMLInputElement>("node-test-entry-ip-enabled");
  const entryRegionEnabled = byId<HTMLInputElement>("node-test-entry-region-enabled");
  const entryTypeEnabled = byId<HTMLInputElement>("node-test-entry-type-enabled");
  const entryDnsUrl = byId<HTMLInputElement>("node-test-entry-dns-url");
  const entryDnsUrlRow = byId<HTMLLabelElement>("node-test-entry-dns-url-row");
  const entryIpFamily = byId<HTMLSelectElement>("node-test-entry-ip-family");
  const entryDnsTimeout = byId<HTMLInputElement>("node-test-entry-dns-timeout");
  const entryDnsRetries = byId<HTMLInputElement>("node-test-entry-dns-retries");
  const entryConcurrency = byId<HTMLInputElement>("node-test-entry-concurrency");
  const entryMode = byId<HTMLSelectElement>("node-test-entry-concurrency-mode");
  const exitIpFamily = byId<HTMLSelectElement>("node-test-exit-ip-family");
  const exitIpEnabled = byId<HTMLInputElement>("node-test-exit-ip-enabled");
  const exitRegionEnabled = byId<HTMLInputElement>("node-test-exit-region-enabled");
  const exitTypeEnabled = byId<HTMLInputElement>("node-test-exit-type-enabled");
  const exitIpSources = byId<HTMLDivElement>("node-test-exit-ip-sources");
  const exitIpTimeout = byId<HTMLInputElement>("node-test-exit-ip-timeout");
  const exitIpRetries = byId<HTMLInputElement>("node-test-exit-ip-retries");
  const exitConcurrency = byId<HTMLInputElement>("node-test-exit-concurrency");
  const exitMode = byId<HTMLSelectElement>("node-test-exit-concurrency-mode");
  const unlockConcurrency = byId<HTMLInputElement>("node-test-unlock-concurrency");
  const unlockMode = byId<HTMLSelectElement>("node-test-unlock-concurrency-mode");
  const unlockRequestConcurrency = byId<HTMLInputElement>("node-test-unlock-request-concurrency");
  const unlockServiceTimeout = byId<HTMLInputElement>("node-test-service-timeout");
  const unlockServices = byId<HTMLDivElement>("node-test-unlock-services");

  const syncBandwidthConcurrencyRange = () => {
    const max = bandwidthMode.value === "percent" ? 100 : 3;
    bandwidthConcurrency.max = String(max);
    const value = Number(bandwidthConcurrency.value);
    if (Number.isFinite(value) && value > max) bandwidthConcurrency.value = String(max);
  };

  const syncLinkConcurrencyRange = (input: HTMLInputElement, mode: HTMLSelectElement) => {
    const max = mode.value === "percent" ? 100 : 32;
    input.max = String(max);
    const value = Number(input.value);
    if (Number.isFinite(value) && value > max) input.value = String(max);
  };
  const syncEntryConcurrencyRange = () => syncLinkConcurrencyRange(entryConcurrency, entryMode);
  const syncExitConcurrencyRange = () => syncLinkConcurrencyRange(exitConcurrency, exitMode);

  const readSettings = (): TestSettings => {
    const selectedBandwidthConcurrencyMode = concurrencyMode(bandwidthMode.value);
    const selectedEntryConcurrencyMode = concurrencyMode(entryMode.value);
    const selectedExitConcurrencyMode = concurrencyMode(exitMode.value);
    const selectedIds = Array.from(unlockServices.querySelectorAll<HTMLInputElement>("input[data-service-id]:checked"))
      .map(input => input.dataset.serviceId ?? "")
      .filter(Boolean);
    return {
      tcpingTimeoutMs: clampNumber(tcpingTimeout.value, 2_000, 500, 120_000),
      tcpingConcurrencyMode: concurrencyMode(tcpingMode.value),
      tcpingConcurrency: clampNumber(tcpingConcurrency.value, 30, 1, 512),
      url204: url204.value.trim() || DEFAULT_204_URL,
      url204Backup: url204Backup.value.trim(),
      url204WarmupTimeoutMs: clampNumber(url204Warmup.value, 4_000, 1_000, 120_000),
      url204MeasurementTimeoutMs: clampNumber(url204Measurement.value, 1_000, 1_000, 120_000),
      url204ConcurrencyMode: concurrencyMode(url204Mode.value),
      url204Concurrency: clampNumber(url204Concurrency.value, 30, 1, 512),
      bandwidthUrl: bandwidthUrl.value.trim() || DEFAULT_BANDWIDTH_URL,
      bandwidthDurationMs: clampNumber(bandwidthDuration.value, 3_000, 1_000, 60_000),
      bandwidthStreams: clampNumber(bandwidthStreams.value, 4, 1, 8),
      bandwidthConcurrencyMode: selectedBandwidthConcurrencyMode,
      bandwidthConcurrency: clampNumber(bandwidthConcurrency.value, 10, 1, selectedBandwidthConcurrencyMode === "percent" ? 100 : 3),
      entryIpEnabled: entryIpEnabled.checked,
      entryRegionEnabled: entryRegionEnabled.checked,
      entryTypeEnabled: entryTypeEnabled.checked,
      entryConcurrencyMode: selectedEntryConcurrencyMode,
      entryConcurrency: clampNumber(entryConcurrency.value, 30, 1, selectedEntryConcurrencyMode === "percent" ? 100 : 32),
      entryDnsMode: entryDnsMode.value === "cloudflare" || entryDnsMode.value === "google" || entryDnsMode.value === "custom" ? entryDnsMode.value : "system",
      entryDnsUrl: entryDnsUrl.value.trim() || "https://cloudflare-dns.com/dns-query",
      entryIpFamily: entryIpFamily.value === "ipv4" || entryIpFamily.value === "ipv6" ? entryIpFamily.value : "all",
      entryDnsTimeoutMs: clampNumber(entryDnsTimeout.value, 5_000, 1_000, 30_000),
      entryDnsRetries: clampNumber(entryDnsRetries.value, 0, 0, 5),
      exitConcurrencyMode: selectedExitConcurrencyMode,
      exitConcurrency: clampNumber(exitConcurrency.value, 30, 1, selectedExitConcurrencyMode === "percent" ? 100 : 32),
      exitIpEnabled: exitIpEnabled.checked,
      exitRegionEnabled: exitRegionEnabled.checked,
      exitTypeEnabled: exitTypeEnabled.checked,
      exitIpFamily: exitIpFamily.value === "ipv4" || exitIpFamily.value === "ipv6" ? exitIpFamily.value : "auto",
      exitIpSources: Array.from(exitIpSources.querySelectorAll<HTMLInputElement>("input[data-exit-ip-source]:checked"))
        .map(input => input.dataset.exitIpSource ?? "")
        .filter(Boolean),
      exitIpTimeoutMs: clampNumber(exitIpTimeout.value, 10_000, 1_000, 30_000),
      exitIpRetries: clampNumber(exitIpRetries.value, 0, 0, 5),
      unlockConcurrencyMode: concurrencyMode(unlockMode.value),
      unlockConcurrency: clampNumber(unlockConcurrency.value, 30, 1, 512),
      unlockRequestConcurrency: clampNumber(unlockRequestConcurrency.value, 4, 1, 12),
      unlockServiceTimeoutMs: clampNumber(unlockServiceTimeout.value, 3_000, 1_000, 120_000),
      unlockTestIds: selectedIds.length ? selectedIds : [...DEFAULT_UNLOCK_IDS],
    };
  };

  const persist = () => onChange(readSettings());

  const renderUnlockServices = (selectedIds: string[]) => {
    unlockServices.replaceChildren();
    const categories = [
      ["network", "\u7f51\u7edc\u72b6\u6001"],
      ["ai", "AI \u670d\u52a1"],
      ["streaming", "\u6d41\u5a92\u4f53"],
      ["other", "\u5176\u4ed6\u670d\u52a1"],
    ] as const;
    for (const [category, title] of categories) {
      const services = UNLOCK_SERVICES.filter(service => service.category === category);
      if (!services.length) continue;
      const heading = document.createElement("strong");
      heading.className = "test-service-category";
      heading.textContent = title;
      unlockServices.append(heading);
      for (const service of services) {
        const label = document.createElement("label");
        label.className = "test-service-option";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.dataset.serviceId = service.id;
        input.checked = selectedIds.includes(service.id);
        input.addEventListener("change", persist);
        const text = document.createElement("span");
        text.textContent = service.name;
        label.append(input, text);
        unlockServices.append(label);
      }
    }
  };

  const renderExitIpSourceOptions = (selectedIds: string[]) => {
    const orderedSources = [
      ...selectedIds.map(id => EXIT_IP_SOURCES.find(source => source.id === id)).filter((source): source is typeof EXIT_IP_SOURCES[number] => source !== undefined),
      ...EXIT_IP_SOURCES.filter(source => !selectedIds.includes(source.id)),
    ];
    exitIpSources.replaceChildren();
    for (const source of orderedSources) {
      const row = document.createElement("div");
      row.className = "exit-ip-source-row";
      const label = document.createElement("label");
      label.className = "test-service-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.dataset.exitIpSource = source.id;
      input.checked = selectedIds.includes(source.id);
      input.addEventListener("change", () => {
        const checked = exitIpSources.querySelectorAll<HTMLInputElement>("input[data-exit-ip-source]:checked");
        if (!input.checked && checked.length === 0) {
          input.checked = true;
          setStatus("至少保留一个出口 IP 查询源");
          return;
        }
        persist();
      });
      const text = document.createElement("span");
      text.textContent = source.label;
      label.append(input, text);

      const controls = document.createElement("div");
      controls.className = "exit-ip-source-order-controls";
      for (const [offset, icon, action] of [[-1, "↑", "上移"], [1, "↓", "下移"]] as const) {
        const button = document.createElement("button");
        button.className = "settings-link-button";
        button.type = "button";
        button.textContent = icon;
        button.disabled = !input.checked;
        button.setAttribute("aria-label", `${action}${source.label}`);
        button.addEventListener("click", () => {
          const selected = Array.from(exitIpSources.querySelectorAll<HTMLInputElement>("input[data-exit-ip-source]:checked"))
            .map(checkbox => checkbox.dataset.exitIpSource ?? "");
          const index = selected.indexOf(source.id);
          const nextIndex = index + offset;
          if (index < 0 || nextIndex < 0 || nextIndex >= selected.length) return;
          [selected[index], selected[nextIndex]] = [selected[nextIndex]!, selected[index]!];
          renderExitIpSourceOptions(selected);
          persist();
        });
        controls.append(button);
      }
      row.append(label, controls);
      exitIpSources.append(row);
    }
  };

  const applySettings = (settings: TestSettings) => {
    tcpingTimeout.value = String(settings.tcpingTimeoutMs);
    tcpingConcurrency.value = String(settings.tcpingConcurrency);
    tcpingMode.value = settings.tcpingConcurrencyMode;
    url204.value = settings.url204;
    url204Backup.value = settings.url204Backup;
    url204Warmup.value = String(settings.url204WarmupTimeoutMs);
    url204Measurement.value = String(settings.url204MeasurementTimeoutMs);
    url204Concurrency.value = String(settings.url204Concurrency);
    url204Mode.value = settings.url204ConcurrencyMode;
    bandwidthUrl.value = settings.bandwidthUrl;
    bandwidthDuration.value = String(settings.bandwidthDurationMs);
    bandwidthStreams.value = String(settings.bandwidthStreams);
    bandwidthConcurrency.value = String(settings.bandwidthConcurrency);
    bandwidthMode.value = settings.bandwidthConcurrencyMode;
    syncBandwidthConcurrencyRange();
    entryIpEnabled.checked = settings.entryIpEnabled;
    entryRegionEnabled.checked = settings.entryRegionEnabled;
    entryTypeEnabled.checked = settings.entryTypeEnabled;
    entryDnsMode.value = settings.entryDnsMode;
    entryDnsUrl.value = settings.entryDnsUrl;
    entryDnsUrlRow.hidden = settings.entryDnsMode !== "custom";
    entryIpFamily.value = settings.entryIpFamily;
    entryDnsTimeout.value = String(settings.entryDnsTimeoutMs);
    entryDnsRetries.value = String(settings.entryDnsRetries);
    entryConcurrency.value = String(settings.entryConcurrency);
    entryMode.value = settings.entryConcurrencyMode;
    syncEntryConcurrencyRange();
    exitIpEnabled.checked = settings.exitIpEnabled;
    exitRegionEnabled.checked = settings.exitRegionEnabled;
    exitTypeEnabled.checked = settings.exitTypeEnabled;
    exitIpFamily.value = settings.exitIpFamily;
    renderExitIpSourceOptions(settings.exitIpSources);
    exitIpTimeout.value = String(settings.exitIpTimeoutMs);
    exitIpRetries.value = String(settings.exitIpRetries);
    exitConcurrency.value = String(settings.exitConcurrency);
    exitMode.value = settings.exitConcurrencyMode;
    syncExitConcurrencyRange();
    unlockConcurrency.value = String(settings.unlockConcurrency);
    unlockMode.value = settings.unlockConcurrencyMode;
    unlockRequestConcurrency.value = String(settings.unlockRequestConcurrency);
    unlockServiceTimeout.value = String(settings.unlockServiceTimeoutMs);
    renderUnlockServices(settings.unlockTestIds);
  };

  applySettings(initial);
  bandwidthMode.addEventListener("change", syncBandwidthConcurrencyRange);
  entryMode.addEventListener("change", syncEntryConcurrencyRange);
  exitMode.addEventListener("change", syncExitConcurrencyRange);
  entryDnsMode.addEventListener("change", () => {
    entryDnsUrlRow.hidden = entryDnsMode.value !== "custom";
  });
  for (const input of [entryIpEnabled, entryRegionEnabled, entryTypeEnabled, exitIpEnabled, exitRegionEnabled, exitTypeEnabled]) {
    input.addEventListener("click", event => event.stopPropagation());
    input.addEventListener("change", persist);
  }
  for (const input of [
    tcpingTimeout, tcpingConcurrency, tcpingMode,
    url204, url204Backup, url204Warmup, url204Measurement, url204Concurrency, url204Mode,
    bandwidthUrl, bandwidthDuration, bandwidthStreams, bandwidthConcurrency, bandwidthMode,
    entryDnsMode, entryDnsUrl, entryIpFamily, entryDnsTimeout, entryDnsRetries, entryConcurrency, entryMode,
    exitIpFamily, exitIpTimeout, exitIpRetries, exitConcurrency, exitMode,
    unlockConcurrency, unlockMode, unlockRequestConcurrency, unlockServiceTimeout,
  ]) {
    input.addEventListener("change", persist);
  }

  return { readSettings };
}
