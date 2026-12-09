import type { NodeTestKind } from "../../../shared/model/native-contracts.ts";
import { getElement } from "../../../shared/ui/element.ts";
import { createTestScheduler, type ExecuteTest } from "../application/scheduler.ts";
import type { NodeTestEntry } from "../domain/model.ts";
import { kindLabel } from "../domain/presentation.ts";
import { testEnabled, testKindsForGroup, type NodeTestGroup } from "../domain/plans.ts";
import { UNLOCK_SERVICES, type TestSettings } from "../domain/settings.ts";
import { bindTestSettings } from "./settings.ts";

export interface NodeTestUiOptions {
  getEntries: () => readonly NodeTestEntry[];
  onResultsChanged: (entryId?: string, kinds?: readonly NodeTestKind[]) => void;
  onTestStarted: (label: string) => void;
  onTestProgress: (done: number, total: number, label: string) => void;
}

export function initNodeTestUi(
  options: NodeTestUiOptions,
  initial: TestSettings,
  saveSettings: (settings: TestSettings) => void,
  execute: ExecuteTest,
) {
  const kindButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-node-test-kind]"));
  const groupButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-node-test-group]"));
  const selectionControls = Array.from(document.querySelectorAll<HTMLInputElement>("[data-node-test-selection]"));
  const status = getElement<HTMLSpanElement>("node-test-status");
  const scheduler = createTestScheduler(execute);
  const setStatus = (text: string) => { status.textContent = text; };
  let settings = initial;
  const settingControls = bindTestSettings(initial, next => {
    settings = next;
    saveSettings(settings);
    refreshButtons();
    options.onResultsChanged();
  });

  function refreshButtons(total = options.getEntries().length): void {
    for (const button of kindButtons) {
      const kind = button.dataset.nodeTestKind as NodeTestKind | undefined;
      button.disabled = total === 0 || scheduler.isRunning() ||
        !kind || !testEnabled(kind, settings);
    }
    for (const button of groupButtons) {
      const group = button.dataset.nodeTestGroup as NodeTestGroup | undefined;
      button.disabled = total === 0 || scheduler.isRunning() || !group ||
        testKindsForGroup(group, settings).length === 0;
    }
    for (const control of selectionControls) control.disabled = scheduler.isRunning();
    settingControls.refreshEstimates(total);
  }

  async function run(kinds: readonly NodeTestKind[], label: string): Promise<void> {
    const entries = options.getEntries();
    const result = await scheduler.run(kinds, entries, settings, {
      onStarted() {
        options.onTestStarted(label);
        refreshButtons(entries.length);
        setStatus("");
      },
      onProgress(done, entryId, completedKinds) {
        options.onTestProgress(done, entries.length, `正在测试 ${label}`);
        if (entryId !== undefined) options.onResultsChanged(entryId, completedKinds);
      },
    });
    if (!result) return;
    refreshButtons();
    options.onTestProgress(entries.length, entries.length, `${label} 测试完成`);
    setStatus(`测试完成：成功 ${result.succeeded}，失败 ${result.failed}，不具备条件 ${result.unavailable}`);
    options.onResultsChanged();
  }

  for (const button of kindButtons) {
    const kind = button.dataset.nodeTestKind as NodeTestKind | undefined;
    if (kind) button.addEventListener("click", () => void run([kind], kindLabel(kind)));
  }
  for (const button of groupButtons) {
    const group = button.dataset.nodeTestGroup as NodeTestGroup | undefined;
    if (!group) continue;
    const labels: Record<NodeTestGroup, string> = {
      link: "链路质量",
      ip: "IP 质量",
      all: "全量测试",
    };
    button.addEventListener("click", () => void run(testKindsForGroup(group, settings), labels[group]));
  }
  for (const control of selectionControls) {
    const key = control.dataset.nodeTestSelection as "ipBasicEnabled" | "ipUnlockEnabled" | undefined;
    if (!key) continue;
    control.checked = settings[key];
    control.addEventListener("change", () => {
      settingControls.update({ [key]: control.checked });
    });
  }
  refreshButtons();

  return {
    getResult: scheduler.getResult,
    isRunning: scheduler.isRunning,
    clearResults: scheduler.clearResults,
    refreshButtons,
    getLinkDetectionSettings: () => {
      const { entryIpEnabled, entryRegionEnabled, entryTypeEnabled, exitIpEnabled, exitRegionEnabled, exitTypeEnabled } = settings;
      return { entryIpEnabled, entryRegionEnabled, entryTypeEnabled, exitIpEnabled, exitRegionEnabled, exitTypeEnabled };
    },
    getUnlockServices: () => settings.unlockTestIds
      .flatMap(id => UNLOCK_SERVICES.filter(service => service.id === id).map(service => ({ ...service }))),
  };
}
