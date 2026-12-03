
import { getElement as byId } from "../../../shared/ui/element.ts";
import { bindSettingSwitch, bindSettingText, mountSegmentedSetting } from "../../../shared/ui/settings-controls.ts";
import { mountModeNumberSetting, mountNumberSetting, secondsFromMilliseconds } from "../../../shared/ui/settings-number.ts";
import { mountOrderedChecklist } from "../../../shared/ui/settings-order.ts";
import { createSettingSelectionGroup } from "../../../shared/ui/settings-selection.ts";
import type { LinkDetectionSettings } from "../domain/model.ts";
import { testConcurrency, testEnabled } from "../domain/plans.ts";
import {
  DEFAULT_204_URL, DEFAULT_BANDWIDTH_URL, DEFAULT_CUSTOM_DNS_URL,
  EXIT_IP_SOURCES, TEST_CONCURRENCY, TEST_KINDS, TEST_NUMBER_SETTINGS, UNLOCK_SERVICES, UNLOCK_SERVICE_GROUPS,
  testConcurrencyRule, type ConcurrencyMode, type EntryDnsMode, type ExitIpFamilyMode,
  type IpFamilyMode, type TestSettings,
} from "../domain/settings.ts";

export function bindTestSettings(initial: TestSettings, onChange: (settings: TestSettings) => void) {
  let settings = initial;
  let nodeCount = 0;
  const update = (patch: Partial<TestSettings>) => {
    settings = { ...settings, ...patch };
    onChange(settings);
  };

  const timeControls = [
    ["tcpingTimeoutMs", "tcping-timeout", 8_000, 500, [1_000, 2_000, 5_000]],
    ["url204WarmupTimeoutMs", "url204-warmup-timeout", 12_000, 500, [2_000, 4_000, 8_000]],
    ["url204MeasurementTimeoutMs", "url204-measurement-timeout", 6_000, 500, [1_000, 2_000, 5_000]],
    ["bandwidthDurationMs", "bandwidth-duration", 15_000, 1_000, []],
    ["entryDnsTimeoutMs", "entry-dns-timeout", 15_000, 500, [2_000, 5_000, 10_000]],
    ["exitIpTimeoutMs", "exit-ip-timeout", 20_000, 500, [5_000, 10_000, 20_000]],
    ["unlockServiceTimeoutMs", "service-timeout", 12_000, 500, [1_000, 3_000, 5_000]],
  ] as const;
  for (const [key, id, sliderMax, sliderStep, presets] of timeControls) {
    mountNumberSetting(byId(`node-test-${id}`), TEST_NUMBER_SETTINGS[key], settings[key],
      { ...secondsFromMilliseconds, sliderMax, sliderStep, presets }, (value) => update({ [key]: value }));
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

  const concurrencyControls = TEST_KINDS.map((kind) => {
    const { mode, value, limit } = TEST_CONCURRENCY[kind];
    return mountModeNumberSetting<ConcurrencyMode>(byId(`node-test-${kind}-concurrency`), {
      percent: { value: "percent", title: "百分比", unit: "%", rule: testConcurrencyRule(kind, "percent") },
      count: { value: "count", title: "固定数量", unit: "个", rule: testConcurrencyRule(kind, "count") },
    }, settings[mode], settings.concurrencyValues[kind], (nextMode, values) => update({
      [mode]: nextMode,
      [value]: values[nextMode],
      concurrencyValues: { ...settings.concurrencyValues, [kind]: values },
    }), (previewMode, previewValue) => {
      const current = { ...settings, [mode]: previewMode, [value]: previewValue };
      const effective = testEnabled(kind, current) ? Math.min(nodeCount, testConcurrency(kind, current, nodeCount)) : 0;
      return `预计并发 ${effective} 个 · 调度上限 ${limit} 个`;
    });
  });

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
  const dnsMode = byId<HTMLSelectElement>("node-test-entry-dns-mode");
  dnsMode.value = settings.entryDnsMode;
  customDnsRow.hidden = settings.entryDnsMode !== "custom";
  dnsMode.addEventListener("change", () => {
    const entryDnsMode = dnsMode.value as EntryDnsMode;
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
  const unlockCount = byId("node-test-unlock-count");
  const syncUnlockCount = () => {
    unlockCount.textContent = `已选 ${settings.unlockTestIds.length}/${UNLOCK_SERVICES.length}`;
  };
  for (const { id, title, services } of UNLOCK_SERVICE_GROUPS) {
    const items = services.map((service) => ({ value: service.id, title: service.name }));
    const groupIds = new Set(items.map((item) => item.value));
    unlockServices.append(createSettingSelectionGroup(`node-test-unlock-group-${id}`, title, items,
      settings.unlockTestIds.filter((value) => groupIds.has(value)), (selected) => {
        const retained = settings.unlockTestIds.filter((value) => !groupIds.has(value) || selected.includes(value));
        const next = [...new Set([...retained, ...selected])];
        if (!next.length) return "至少保留一项解锁检测服务";
        update({ unlockTestIds: next });
        syncUnlockCount();
      }));
  }
  syncUnlockCount();

  return (total: number) => {
    nodeCount = total;
    for (const control of concurrencyControls) control.refreshEstimate();
  };
}
