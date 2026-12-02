import type { RegionView } from "../../location/api.ts";
import type { NodeCollection, NodeRow, RenameEncoder } from "../../node/api.ts";
import type { NodeTestController } from "../../testing/api.ts";
import { hasEnabledRenameField } from "../domain/preferences.ts";
import { buildRenameName } from "../domain/engine.ts";
import { renameNodes } from "../application/rename.ts";
import type { RenameSettings } from "../domain/model.ts";
import type { RenameElements } from "./elements.ts";

export interface RenameControllerOptions {
  dom: RenameElements;
  settings: RenameSettings;
  saveSettings: (settings: RenameSettings) => void;
  nodes: NodeCollection;
  testing: NodeTestController;
  regions: RegionView;
  encode: RenameEncoder;
  isConversionRunning: () => boolean;
  getFilteredOutputEntries: () => readonly NodeRow[];
  renderOutput: () => void;
  showToast: (message: string, isError?: boolean) => void;
}

export function mountRenameController({
  dom, settings: initialSettings, saveSettings, nodes, testing, regions, encode,
  isConversionRunning, getFilteredOutputEntries, renderOutput, showToast,
}: RenameControllerOptions) {
  let settings = initialSettings;
  const bindings: Array<[HTMLInputElement, "entry" | "exit" | "route", string]> = [
    [dom.entryRegion, "entry", "region"],
    [dom.entryType, "entry", "type"],
    [dom.entryIp, "entry", "ip"],
    [dom.entryTcping, "entry", "tcping"],
    [dom.exitRegion, "exit", "region"],
    [dom.exitType, "exit", "type"],
    [dom.exitIp, "exit", "ip"],
    [dom.exitUnlock, "exit", "unlockSummary"],
    [dom.routeProtocol, "route", "protocol"],
    [dom.route204, "route", "url204"],
    [dom.routeAverageSpeed, "route", "averageSpeed"],
    [dom.routePeakSpeed, "route", "peakSpeed"],
    [dom.routeOriginalName, "route", "originalName"],
    [dom.routeNumber, "route", "number"],
  ];

  function isBusy(): boolean {
    return isConversionRunning() || testing.isRunning() || regions.isLookupRunning();
  }

  function updatePreview(): void {
    const entries = getFilteredOutputEntries();
    const first = entries[0];
    const preview = first
      ? buildRenameName(first, settings, testing, regions, 1)
      : null;
    dom.preview.textContent = preview ?? (first ? "当前数据没有可用的命名字段" : "当前筛选范围没有节点");
    dom.button.disabled = entries.length === 0 || isBusy() || !hasEnabledRenameField(settings);
  }

  for (const [input, group, key] of bindings) {
    input.checked = settings[group][key as keyof RenameSettings[typeof group]] as boolean;
    input.addEventListener("change", () => {
      settings = {
        ...settings,
        [group]: { ...settings[group], [key]: input.checked },
      } as RenameSettings;
      saveSettings(settings);
      updatePreview();
    });
  }

  function batchRenameCurrentOutput(): void {
    if (isBusy()) {
      showToast("请等待当前转换、地区识别或节点测试完成", true);
      return;
    }
    if (!hasEnabledRenameField(settings)) {
      showToast("请至少启用一个命名字段", true);
      return;
    }
    const entries = getFilteredOutputEntries();
    if (entries.length === 0) return;
    const renamed = renameNodes({ entries, settings, nodes, testing, regions, encode, isConversionRunning });
    if (renamed === 0) {
      showToast("当前筛选范围内的节点名称没有变化", true);
      return;
    }
    renderOutput();
    showToast(`批量重命名完成：${renamed}/${entries.length} 个节点`);
    updatePreview();
  }

  dom.button.addEventListener("click", batchRenameCurrentOutput);
  updatePreview();
  return { refresh: updatePreview };
}
