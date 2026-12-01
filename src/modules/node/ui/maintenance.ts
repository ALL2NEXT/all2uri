import type { NodeTestController } from "../../testing/api.ts";
import type { NodeCollection, RenameEncoder } from "../application/collection.ts";
import { buildBatchRenameName, duplicateRowIds, hasFailedTestResult } from "../domain/maintenance.ts";
import type { BatchRenameSettings, CleaningSettings, NodeRow } from "../domain/model.ts";
import type { NodeElements } from "./elements.ts";
import { DEFAULT_CLEANING_SETTINGS, normalizeCleaningThreshold } from "../domain/preferences.ts";

export interface NodeMaintenanceOptions {
  dom: NodeElements;
  nodes: NodeCollection;
  encode: RenameEncoder;
  testing: NodeTestController;
  isRunning: () => boolean;
  isRegionLookupRunning: () => boolean;
  getFilteredOutputEntries: () => readonly NodeRow[];
  regionName: (id: string) => string | null;
  renderOutputFilter: () => void;
  showToast: (message: string, isError?: boolean) => void;
}

interface Preferences {
  initialRename: BatchRenameSettings;
  initialCleaning: CleaningSettings;
  saveBatchRenameSettings: (settings: BatchRenameSettings) => void;
  saveCleaningSettings: (settings: CleaningSettings) => void;
}

export function mountNodeMaintenance({
  dom, nodes, encode, testing, isRunning, isRegionLookupRunning, getFilteredOutputEntries,
  regionName, renderOutputFilter, showToast,
}: NodeMaintenanceOptions, {
  initialRename, initialCleaning, saveBatchRenameSettings, saveCleaningSettings,
}: Preferences) {
  let batchRenameSettings = initialRename;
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

  const batchRenameInputBindings: Array<
    [keyof BatchRenameSettings, HTMLInputElement]
  > = [
    ["region", dom.batchRenameRegion],
    ["entry", dom.batchRenameEntry],
    ["exit", dom.batchRenameExit],
    ["tcping", dom.batchRenameTcping],
    ["url204", dom.batchRenameUrl204],
    ["averageSpeed", dom.batchRenameAverageSpeed],
    ["peakSpeed", dom.batchRenamePeakSpeed],
    ["unlockSummary", dom.batchRenameUnlockSummary],
    ["keepOriginalName", dom.batchRenameKeepOriginalName],
  ];
  for (const [key, input] of batchRenameInputBindings) {
    input.checked = batchRenameSettings[key];
    input.addEventListener("change", () => {
      batchRenameSettings = {
        ...batchRenameSettings,
        [key]: input.checked,
      };
      saveBatchRenameSettings(batchRenameSettings);
    });
  }

  function batchRenameCurrentOutput() {
    if (
      isRunning() ||
      isRegionLookupRunning() ||
      testing.isRunning()
    ) {
      showToast("请等待当前转换、地区识别或节点测试完成", true);
      return;
    }
    const entries = getFilteredOutputEntries();
    if (entries.length === 0) return;

    const names = new Map<string, string>();
    for (const entry of entries) {
      const name = buildBatchRenameName(entry, batchRenameSettings, testing.getResult, regionName(entry.id));
      if (name) names.set(entry.id, name);
    }
    const renamed = nodes.rename(names, encode);
    if (renamed > 0) {
      renderOutputFilter();
    }
    if (renamed === 0) {
      showToast("没有可用的已识别地区或测试结果；请检查重命名勾选项", true);
      return;
    }
    showToast(
      `批量重命名完成：${renamed}/${entries.length} 个节点`,
    );
  }


  function removeOutputEntries(ids: string[]): void {
    if (!ids.length) return;
    nodes.remove(ids);
    renderOutputFilter();
  }

  function cleaningIsBlocked(): boolean {
    return (
      isRunning() ||
      isRegionLookupRunning() ||
      testing.isRunning()
    );
  }

  function refreshCleaningButtons(): void {
    const disabled =
      getFilteredOutputEntries().length === 0 || cleaningIsBlocked();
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

  function refreshButtons(): void {
    refreshCleaningButtons();
    dom.batchRenameButton.disabled = getFilteredOutputEntries().length === 0 || cleaningIsBlocked();
  }

  dom.batchRenameButton.addEventListener("click", batchRenameCurrentOutput);
  dom.cleanFailedNodesButton.addEventListener("click", deleteFailedTestNodes);
  dom.cleanDuplicateNodesButton.addEventListener("click", deleteDuplicateOutputNodes);

  return { refreshButtons };
}
