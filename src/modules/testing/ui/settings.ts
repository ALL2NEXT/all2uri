
import { getElement as byId } from "../../../shared/ui/element.ts";
import { bindSettingSwitch, bindSettingText, createSettingCheckbox, mountSegmentedSetting } from "../../../shared/ui/settings-controls.ts";
import { mountModeNumberSetting, mountNumberSetting, secondsFromMilliseconds } from "../../../shared/ui/settings-number.ts";
import { mountOrderedChecklist } from "../../../shared/ui/settings-order.ts";
import type { LinkDetectionSettings } from "../domain/model.ts";
import { testEnabled } from "../domain/plans.ts";
import {
  DEFAULT_204_URL, DEFAULT_BANDWIDTH_URL, DEFAULT_CUSTOM_DNS_URL,
  EXIT_IP_SOURCES, TEST_CONCURRENCY, TEST_KINDS, TEST_NUMBER_SETTINGS, UNLOCK_SERVICES,
  testConcurrencyRule, type ConcurrencyMode, type EntryDnsMode, type ExitIpFamilyMode,
  type IpFamilyMode, type TestSettings,
} from "../domain/settings.ts";

export function bindTestSettings(initial: TestSettings, onChange: (settings: TestSettings) => void): void {
  let settings = initial;
  const update = (patch: Partial<TestSettings>) => {
    settings = { ...settings, ...patch };
    onChange(settings);
  };

  const timeControls = [
    ["tcpingTimeoutMs", "tcping-timeout"],
    ["url204WarmupTimeoutMs", "url204-warmup-timeout"],
    ["url204MeasurementTimeoutMs", "url204-measurement-timeout"],
    ["bandwidthDurationMs", "bandwidth-duration"],
    ["entryDnsTimeoutMs", "entry-dns-timeout"],
    ["exitIpTimeoutMs", "exit-ip-timeout"],
    ["unlockServiceTimeoutMs", "service-timeout"],
  ] as const;
  for (const [key, id] of timeControls) {
    mountNumberSetting(byId(`node-test-${id}`), TEST_NUMBER_SETTINGS[key], settings[key], secondsFromMilliseconds,
      (value) => update({ [key]: value }));
  }

  const countControls = [
    ["bandwidthStreams", "bandwidth-streams", "条"],
    ["entryDnsRetries", "entry-dns-retries", "次"],
    ["exitIpRetries", "exit-ip-retries", "次"],
    ["unlockRequestConcurrency", "unlock-request-concurrency", "个"],
  ] as const;
  for (const [key, id, unit] of countControls) {
    mountNumberSetting(byId(`node-test-${id}`), TEST_NUMBER_SETTINGS[key], settings[key], { unit },
      (value) => update({ [key]: value }));
  }

  for (const kind of TEST_KINDS) {
    const { mode, value } = TEST_CONCURRENCY[kind];
    mountModeNumberSetting<ConcurrencyMode>(byId(`node-test-${kind}-concurrency`), {
      percent: { value: "percent", title: "百分比", unit: "%", rule: testConcurrencyRule(kind, "percent") },
      count: { value: "count", title: "固定数量", unit: "个", rule: testConcurrencyRule(kind, "count") },
    }, settings[mode], settings.concurrencyValues[kind], (nextMode, values) => update({
      [mode]: nextMode,
      [value]: values[nextMode],
      concurrencyValues: { ...settings.concurrencyValues, [kind]: values },
    }));
  }

  const urls = [
    ["url204", "url204", DEFAULT_204_URL],
    ["url204Backup", "url204-backup", ""],
    ["bandwidthUrl", "bandwidth-url", DEFAULT_BANDWIDTH_URL],
    ["entryDnsUrl", "entry-dns-url", DEFAULT_CUSTOM_DNS_URL],
  ] as const;
  for (const [key, id, fallback] of urls) {
    const input = byId<HTMLInputElement>(`node-test-${id}`);
    input.value = settings[key];
    bindSettingText(input, () => {
      input.value = input.value.trim() || fallback;
      if (input.value !== settings[key]) update({ [key]: input.value });
    });
  }

  const customDnsRow = byId("node-test-entry-dns-url-row");
  customDnsRow.hidden = settings.entryDnsMode !== "custom";
  mountSegmentedSetting<EntryDnsMode>(byId("node-test-entry-dns-mode"), [
    { value: "system", title: "系统 DNS" },
    { value: "cloudflare", title: "Cloudflare DoH" },
    { value: "google", title: "Google DoH" },
    { value: "custom", title: "自定义 DoH" },
  ], settings.entryDnsMode, (entryDnsMode) => {
    customDnsRow.hidden = entryDnsMode !== "custom";
    update({ entryDnsMode });
  });

  const ipFamilies = [
    { value: "ipv4", title: "仅 IPv4" },
    { value: "ipv6", title: "仅 IPv6" },
  ] as const;
  mountSegmentedSetting<IpFamilyMode>(byId("node-test-entry-ip-family"), [
    { value: "all", title: "全部地址" }, ...ipFamilies,
  ], settings.entryIpFamily, (entryIpFamily) => update({ entryIpFamily }));

  const exitOrderHelp = byId("node-test-exit-ip-order-help");
  const syncExitOrderHelp = () => {
    exitOrderHelp.textContent = settings.exitIpFamily === "auto" && !settings.exitIpSourcesCustomOrder
      ? "默认优先匹配节点地址族。调整查询源后，按列表顺序查询。"
      : "按列表顺序尝试与所选地址族匹配的查询源。";
  };
  mountSegmentedSetting<ExitIpFamilyMode>(byId("node-test-exit-ip-family"), [
    { value: "auto", title: "自动" }, ...ipFamilies,
  ], settings.exitIpFamily, (exitIpFamily) => {
    update({ exitIpFamily });
    syncExitOrderHelp();
  });
  mountOrderedChecklist(byId("node-test-exit-ip-sources"), EXIT_IP_SOURCES, settings.exitIpSources, (exitIpSources) => {
    update({ exitIpSources, exitIpSourcesCustomOrder: true });
    syncExitOrderHelp();
  }, "至少保留一个出口 IP 查询源");
  syncExitOrderHelp();

  const scheduling = {
    entry: byId<HTMLFieldSetElement>("node-test-entry-scheduling"),
    exit: byId<HTMLFieldSetElement>("node-test-exit-scheduling"),
  };
  const switches = [
    ["entryIpEnabled", "entry-ip"],
    ["entryRegionEnabled", "entry-region"],
    ["entryTypeEnabled", "entry-type"],
    ["exitIpEnabled", "exit-ip"],
    ["exitRegionEnabled", "exit-region"],
    ["exitTypeEnabled", "exit-type"],
  ] as const satisfies readonly [keyof LinkDetectionSettings, string][];
  const syncScheduling = () => {
    scheduling.entry.disabled = !testEnabled("entry", settings);
    scheduling.exit.disabled = !testEnabled("exit", settings);
  };
  for (const [key, id] of switches) {
    bindSettingSwitch(byId(`node-test-${id}-enabled`), settings[key], (checked) => {
      update({ [key]: checked });
      syncScheduling();
    });
  }
  syncScheduling();

  const unlockServices = byId("node-test-unlock-services");
  const unlockFeedback = byId("node-test-unlock-feedback");
  const categories = [
    ["network", "网络状态"], ["ai", "AI 服务"], ["streaming", "流媒体"], ["other", "其他服务"],
  ] as const;
  for (const [category, title] of categories) {
    const heading = document.createElement("h3");
    heading.className = "settings-options-heading";
    heading.textContent = title;
    unlockServices.append(heading);
    for (const service of UNLOCK_SERVICES.filter((service) => service.category === category)) {
      const { label, input } = createSettingCheckbox(service.name, settings.unlockTestIds.includes(service.id));
      input.addEventListener("change", () => {
        const selected = settings.unlockTestIds;
        if (!input.checked && selected.length === 1) {
          input.checked = true;
          unlockFeedback.textContent = "至少保留一项解锁检测服务";
          return;
        }
        unlockFeedback.textContent = "";
        const ids = input.checked ? [...selected, service.id] : selected.filter((id) => id !== service.id);
        update({ unlockTestIds: ids });
      });
      unlockServices.append(label);
    }
  }
}
