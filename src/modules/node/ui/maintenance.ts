import type { NodeTestController } from "../../testing/api.ts";
import type { NodeCollection } from "../application/collection.ts";
import { duplicateRowIds, hasFailedTestResult } from "../domain/maintenance.ts";
import type { CleaningSettings, NodeRow } from "../domain/model.ts";
import type { NodeElements } from "./elements.ts";
import { DEFAULT_CLEANING_SETTINGS, normalizeCleaningThreshold } from "../domain/preferences.ts";

export interface NodeMaintenanceOptions {
  dom: NodeElements;
  nodes: NodeCollection;
  testing: NodeTestController;
  isRunning: () => boolean;
  isRegionLookupRunning: () => boolean;
  getFilteredOutputEntries: () => readonly NodeRow[];
  renderOutputFilter: () => void;
  showToast: (message: string, isError?: boolean) => void;
}

export function mountNodeMaintenance(
  { dom, nodes, testing, isRunning, isRegionLookupRunning, getFilteredOutputEntries,
    renderOutputFilter, showToast }: NodeMaintenanceOptions,
  { initialCleaning, saveCleaningSettings }: {
    initialCleaning: CleaningSettings;
    saveCleaningSettings: (settings: CleaningSettings) => void;
  },
) {
  let cleaningSettings = initialCleaning;
  const cleaningThresholdBindings: Array<
    [HTMLInputElement, keyof CleaningSettings, number]
  > = [
    [dom.cleanTcpingThreshold, "tcpingFailureThresholdMs", 120_000],
    [dom.cleanUrl204Threshold, "url204FailureThresholdMs", 120_000],
    [dom.cleanBandwidthThreshold, "bandwidthFailureThresholdMbps", 10_000],
  ];
  for (const [input, key, maximum] of cleaningThresholdBindings) {
    input.value = String(cleaningSettings[key]);
    input.addEventListener("change", () => {
      cleaningSettings = {
        ...cleaningSettings,
        [key]: normalizeCleaningThreshold(
          input.value,
          DEFAULT_CLEANING_SETTINGS[key],
          maximum,
        ),
      };
      input.value = String(cleaningSettings[key]);
      saveCleaningSettings(cleaningSettings);
    });
  }

  function cleaningIsBlocked(): boolean {
    return isRunning() || isRegionLookupRunning() || testing.isRunning();
  }

  function removeOutputEntries(ids: string[]): void {
    if (!ids.length) return;
    nodes.remove(ids);
    renderOutputFilter();
  }

  function refreshButtons(): void {
    const disabled = getFilteredOutputEntries().length === 0 || cleaningIsBlocked();
    dom.cleanFailedNodesButton.disabled = disabled;
    dom.cleanDuplicateNodesButton.disabled = disabled;
  }

  function deleteFailedTestNodes(): void {
    if (cleaningIsBlocked()) {
      showToast("请等待当前转换、地区识别或节点测试完成", true);
      return;
    }
    const failedIds = getFilteredOutputEntries()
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
    const duplicateIds = duplicateRowIds(getFilteredOutputEntries());
    if (duplicateIds.length === 0) {
      showToast("没有重复节点");
      return;
    }
    removeOutputEntries(duplicateIds);
    showToast(`已删除 ${duplicateIds.length} 个重复节点`);
  }

  dom.cleanFailedNodesButton.addEventListener("click", deleteFailedTestNodes);
  dom.cleanDuplicateNodesButton.addEventListener("click", deleteDuplicateOutputNodes);
  return { refreshButtons };
}
