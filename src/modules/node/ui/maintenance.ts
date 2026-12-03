import { bindSettingSwitch, createSettingCheckbox, mountSegmentedSetting } from "../../../shared/ui/settings-controls.ts";
import { PROXY_PROTOCOL_OPTIONS } from "../../../shared/model/proxy-protocols.ts";
import type { NodeTestController } from "../../testing/api.ts";
import { mountNumberSetting } from "../../../shared/ui/settings-number.ts";
import type { NodeCollection } from "../application/collection.ts";
import { cleaningListRowIds, cleaningRulesError, duplicateRowIds, hasFailedTestResult } from "../domain/maintenance.ts";
import type { CleaningListMode, CleaningSettings, NodeCleaningRules, NodeRow } from "../domain/model.ts";
import type { NodeElements } from "./elements.ts";
import { CLEANING_THRESHOLD_SETTINGS } from "../domain/preferences.ts";

export interface NodeMaintenanceOptions {
  dom: NodeElements;
  nodes: NodeCollection;
  testing: NodeTestController;
  isRunning: () => boolean;
  isRegionLookupRunning: () => boolean;
  getOutputEntries: () => readonly NodeRow[];
  getCountryCode: (id: string) => string | null;
  regionOptions: readonly { value: string; label: string }[];
  renderOutput: () => void;
  showToast: (message: string, isError?: boolean) => void;
}

export function mountNodeMaintenance(
  {
    dom, nodes, testing, isRunning, isRegionLookupRunning, getOutputEntries,
    getCountryCode, regionOptions, renderOutput, showToast,
  }: NodeMaintenanceOptions,
  {
    initialCleaning,
    saveCleaningSettings,
    initialRules,
    saveCleaningRules,
  }: {
    initialCleaning: CleaningSettings;
    saveCleaningSettings: (settings: CleaningSettings) => void;
    initialRules: NodeCleaningRules;
    saveCleaningRules: (rules: NodeCleaningRules) => void;
  },
) {
  let cleaningSettings = initialCleaning;
  let cleaningRules = initialRules;
  const thresholds = [
    [dom.cleanTcpingThreshold, "tcpingFailureThresholdMs", { unit: "ms", sliderMin: 100, sliderMax: 5_000, sliderStep: 100 }],
    [dom.cleanUrl204Threshold, "url204FailureThresholdMs", { unit: "ms", sliderMin: 100, sliderMax: 5_000, sliderStep: 100 }],
    [dom.cleanBandwidthThreshold, "bandwidthFailureThresholdMbps", { unit: "Mbps", sliderMax: 20 }],
  ] as const;
  for (const [row, key, presentation] of thresholds) {
    mountNumberSetting(row, CLEANING_THRESHOLD_SETTINGS[key], cleaningSettings[key], { ...presentation, precise: true }, (value) => {
      cleaningSettings = { ...cleaningSettings, [key]: value };
      saveCleaningSettings(cleaningSettings);
    });
  }

  function updateRuleSummaries() {
    dom.cleanProtocolsSummary.textContent = !cleaningRules.protocolsEnabled
      ? "未启用"
      : cleaningRules.protocols.length
        ? `已选 ${cleaningRules.protocols.length} 种协议`
        : "未选择协议";
    dom.cleanRegionsSummary.textContent = !cleaningRules.regionsEnabled
      ? "未启用"
      : cleaningRules.regions.length
        ? `已选 ${cleaningRules.regions.length} 个地区`
        : "未选择地区";
  }

  function updateRules(patch: Partial<NodeCleaningRules>) {
    cleaningRules = { ...cleaningRules, ...patch };
    saveCleaningRules(cleaningRules);
    updateRuleSummaries();
  }

  function renderOptions<Value extends string>(
    container: HTMLFieldSetElement,
    options: readonly { value: Value; label: string }[],
    selected: readonly Value[],
    onChange: (values: Value[]) => void,
    searchInput?: HTMLInputElement,
  ) {
    const items = options.map(({ value, label: caption }) => {
      const option = createSettingCheckbox(caption, selected.includes(value));
      option.input.value = value;
      return { ...option, value };
    });
    for (const item of items) {
      item.input.addEventListener("change", () => {
        onChange(items.filter(({ input }) => input.checked).map(({ value }) => value));
      });
    }
    const renderVisibleOptions = () => {
      const query = searchInput?.value.trim().toLocaleLowerCase() ?? "";
      const visible = query
        ? items.filter(({ label, value }) => `${label.textContent} ${value}`.toLocaleLowerCase().includes(query))
        : items;
      const empty = document.createElement("p");
      empty.className = "settings-description";
      empty.textContent = "没有匹配的国家或地区。";
      container.replaceChildren(
        ...(searchInput ? [searchInput] : []),
        ...visible.map(({ label }) => label),
        ...(query && visible.length === 0 ? [empty] : []),
      );
    };
    if (searchInput) searchInput.oninput = renderVisibleOptions;
    renderVisibleOptions();
  }

  renderOptions(
    dom.cleanProtocolsOptions,
    PROXY_PROTOCOL_OPTIONS,
    cleaningRules.protocols,
    (protocols) => updateRules({ protocols }),
  );
  renderOptions(
    dom.cleanRegionsOptions,
    regionOptions,
    cleaningRules.regions,
    (regions) => updateRules({ regions }),
    dom.cleanRegionsSearch,
  );
  mountSegmentedSetting<CleaningListMode>(
    dom.cleanListMode,
    [
      { value: "whitelist", title: "白名单" },
      { value: "blacklist", title: "黑名单" },
    ],
    cleaningRules.mode,
    (mode) => updateRules({ mode }),
  );
  bindSettingSwitch(dom.cleanProtocolsEnabled, cleaningRules.protocolsEnabled,
    (protocolsEnabled) => updateRules({ protocolsEnabled }));
  bindSettingSwitch(dom.cleanRegionsEnabled, cleaningRules.regionsEnabled,
    (regionsEnabled) => updateRules({ regionsEnabled }));
  updateRuleSummaries();

  function cleaningIsBlocked(): boolean {
    return isRunning() || isRegionLookupRunning() || testing.isRunning();
  }

  function removeOutputEntries(ids: string[]): void {
    if (!ids.length) return;
    nodes.remove(ids);
    renderOutput();
  }

  function refreshButtons(): void {
    const disabled = getOutputEntries().length === 0 || cleaningIsBlocked();
    dom.cleanByListButton.disabled = disabled;
    dom.cleanFailedNodesButton.disabled = disabled;
    dom.cleanDuplicateNodesButton.disabled = disabled;
  }

  function deleteNodesByList(): void {
    if (cleaningIsBlocked()) {
      showToast("请等待当前转换、地区识别或节点测试完成", true);
      return;
    }
    const error = cleaningRulesError(cleaningRules);
    if (error) {
      showToast(error, true);
      return;
    }
    const ids = cleaningListRowIds(getOutputEntries(), getCountryCode, cleaningRules);
    if (ids.length === 0) {
      showToast("没有符合名单条件、需要清洗的节点");
      return;
    }
    removeOutputEntries(ids);
    showToast(`已按${cleaningRules.mode === "whitelist" ? "白名单" : "黑名单"}清洗 ${ids.length} 个节点`);
  }

  function deleteFailedTestNodes(): void {
    if (cleaningIsBlocked()) {
      showToast("请等待当前转换、地区识别或节点测试完成", true);
      return;
    }
    const failedIds = getOutputEntries()
      .filter((entry) => hasFailedTestResult(entry.id, testing.getResult, cleaningSettings))
      .map((entry) => entry.id);
    if (failedIds.length === 0) {
      showToast("没有测试不合格节点");
      return;
    }
    removeOutputEntries(failedIds);
    showToast(`已删除 ${failedIds.length} 个测试不合格节点`);
  }

  function deleteDuplicateOutputNodes(): void {
    if (cleaningIsBlocked()) {
      showToast("请等待当前转换、地区识别或节点测试完成", true);
      return;
    }
    const duplicateIds = duplicateRowIds(getOutputEntries());
    if (duplicateIds.length === 0) {
      showToast("没有重复节点");
      return;
    }
    removeOutputEntries(duplicateIds);
    showToast(`已删除 ${duplicateIds.length} 个重复节点`);
  }

  dom.cleanByListButton.addEventListener("click", deleteNodesByList);
  dom.cleanFailedNodesButton.addEventListener("click", deleteFailedTestNodes);
  dom.cleanDuplicateNodesButton.addEventListener("click", deleteDuplicateOutputNodes);
  return { refreshButtons };
}
